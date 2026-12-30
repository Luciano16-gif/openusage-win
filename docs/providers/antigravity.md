# Antigravity

1. [Install the Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli). OpenUsage requires version 1.5.22 or later.
2. Run `agy` in your terminal and sign in with your Google account.
3. In OpenUsage, enable Antigravity to load your first reading.

While Antigravity is enabled, OpenUsage refreshes at startup and at your chosen interval. You can also refresh manually. Each refresh runs `agy usage --json` using the account signed in to the CLI. The Antigravity desktop app can stay closed.

If the CLI needs you to sign in, the provider shows a red alert. Run `agy` to sign in, then refresh.

Overview shows the five-hour and weekly limits for Gemini and the shared Claude/GPT quota. **Claude Weekly** stays visible even at 0% remaining when the CLI reports it. Open Antigravity to see Argon's weekly limit.
