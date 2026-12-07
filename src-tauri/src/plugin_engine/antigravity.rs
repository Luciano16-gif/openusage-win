use super::host_api::{ProbeDeadline, hidden_command};
use rquickjs::{Ctx, Exception, Function, Object};
use std::io::{self, Read};
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::mpsc::{Receiver, RecvTimeoutError, sync_channel};
use std::time::{Duration, Instant};

const INSTALL: &str = "Install Antigravity CLI (agy) 1.5.22 or later, then refresh.";
const SIGN_IN: &str = "Sign in with agy in your terminal, then refresh.";
const FAILED: &str = "Antigravity CLI couldn't read usage. Try refreshing again.";
const TIMED_OUT: &str = "Antigravity CLI timed out. Try refreshing again.";
const MAX_OUTPUT: u64 = 4 * 1024 * 1024;

pub(super) fn inject<'js>(
    ctx: &Ctx<'js>,
    host: &Object<'js>,
    deadline: ProbeDeadline,
) -> rquickjs::Result<()> {
    host.set(
        "antigravityUsage",
        Function::new(
            ctx.clone(),
            move |ctx_inner: Ctx<'_>| -> rquickjs::Result<String> {
                read_usage(deadline).map_err(|message| {
                    log::warn!("[plugin:antigravity] {message}");
                    Exception::throw_message(&ctx_inner, message)
                })
            },
        )?,
    )
}

fn executable() -> Option<PathBuf> {
    let mut directories = Vec::new();
    if cfg!(windows) {
        directories.extend(dirs::data_local_dir().map(|dir| dir.join("agy").join("bin")));
    } else {
        directories.extend(dirs::home_dir().map(|dir| dir.join(".local").join("bin")));
        directories.extend([
            PathBuf::from("/opt/homebrew/bin"),
            PathBuf::from("/usr/local/bin"),
        ]);
    }
    if let Some(path) = std::env::var_os("PATH") {
        directories.extend(std::env::split_paths(&path));
    }
    let name = if cfg!(windows) { "agy.exe" } else { "agy" };
    directories
        .into_iter()
        .filter(|dir| dir.is_absolute())
        .map(|dir| dir.join(name))
        .find(|path| path.is_file())
}

fn capture(pipe: impl Read + Send + 'static) -> Receiver<io::Result<Vec<u8>>> {
    let (tx, rx) = sync_channel(1);
    std::thread::spawn(move || {
        let mut bytes = Vec::new();
        let result = pipe.take(MAX_OUTPUT + 1).read_to_end(&mut bytes);
        let _ = tx.send(result.map(|_| bytes));
    });
    rx
}

fn read_output(rx: Receiver<io::Result<Vec<u8>>>, end: Instant) -> Result<String, &'static str> {
    let bytes = match rx.recv_timeout(end.saturating_duration_since(Instant::now())) {
        Ok(Ok(bytes)) if bytes.len() as u64 <= MAX_OUTPUT => bytes,
        Err(RecvTimeoutError::Timeout) => return Err(TIMED_OUT),
        _ => return Err(FAILED),
    };
    String::from_utf8(bytes).map_err(|_| FAILED)
}

fn read_usage(deadline: ProbeDeadline) -> Result<String, &'static str> {
    let program = executable().ok_or(INSTALL)?;
    let timeout = deadline
        .clamp_duration(Duration::from_secs(25))
        .ok_or(TIMED_OUT)?;
    let end = Instant::now() + timeout;
    let mut child = hidden_command(program)
        .args(["usage", "--json"])
        .env("AGY_CLI_DISABLE_AUTO_UPDATE", "true")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|err| match err.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::PermissionDenied => INSTALL,
            _ => FAILED,
        })?;
    let stdout = capture(child.stdout.take().expect("piped stdout"));
    let stderr = capture(child.stderr.take().expect("piped stderr"));

    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Ok(status),
            Ok(None) if Instant::now() < end => std::thread::sleep(Duration::from_millis(25)),
            Ok(None) => break Err(TIMED_OUT),
            Err(_) => break Err(FAILED),
        }
    };
    match status {
        Ok(status) if status.success() => read_output(stdout, end),
        Ok(_) => {
            let error = read_output(stderr, end)?;
            Err(cli_error(&error))
        }
        Err(message) => {
            if child.kill().is_ok() {
                let _ = child.wait();
            }
            Err(message)
        }
    }
}

fn cli_error(stderr: &str) -> &'static str {
    if stderr.contains(r#"unexpected argument "usage""#) {
        INSTALL
    } else if stderr.contains("Please sign in to view account usage") {
        SIGN_IN
    } else {
        FAILED
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn antigravity_host_can_drop_its_quickjs_runtime() {
        let runtime = rquickjs::Runtime::new().unwrap();
        let context = rquickjs::Context::full(&runtime).unwrap();
        context.with(|ctx| {
            let host = Object::new(ctx.clone()).unwrap();
            inject(&ctx, &host, ProbeDeadline::none()).unwrap();
            ctx.globals().set("host", host).unwrap();
            assert!(
                ctx.eval::<bool, _>("typeof host.antigravityUsage === 'function'")
                    .unwrap()
            );
        });
        drop(context);
        drop(runtime);
    }

    #[test]
    fn cli_errors_do_not_expose_raw_output() {
        assert_eq!(cli_error(r#"unexpected argument "usage""#), INSTALL);
        assert_eq!(cli_error("Please sign in to view account usage"), SIGN_IN);
        assert_eq!(cli_error("Unexpected error: access_token=secret"), FAILED);
    }
}
