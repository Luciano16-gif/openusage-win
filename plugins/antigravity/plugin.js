(function () {
  const hourMs = 60 * 60 * 1000
  const metrics = [
    ["gemini-5h", "Session", "5h", 5 * hourMs],
    ["gemini-weekly", "Weekly", "weekly", 7 * 24 * hourMs],
    ["gemini-argon-wtu-weekly", "Argon Weekly", "weekly", 7 * 24 * hourMs],
    ["3p-5h", "Claude", "5h", 5 * hourMs],
    ["3p-weekly", "Claude Weekly", "weekly", 7 * 24 * hourMs],
  ]
  const invalidResponse = "Antigravity CLI returned invalid usage data. Try refreshing again."

  function resetTime(value) {
    if (value == null) return undefined
    if (typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) {
      throw new Error(invalidResponse)
    }
    const day = value.slice(0, 10)
    const calendarDate = new Date(day + "T00:00:00Z")
    const timestamp = Date.parse(value)
    if (!Number.isFinite(timestamp) || !Number.isFinite(calendarDate.getTime()) ||
        calendarDate.toISOString().slice(0, 10) !== day) {
      throw new Error(invalidResponse)
    }
    return timestamp > 0 ? value : undefined
  }

  function probe(ctx) {
    const output = ctx.host.antigravityUsage()
    let response
    try {
      response = JSON.parse(output)
    } catch {
      throw new Error(invalidResponse)
    }

    const command = response?.command
    const groups = command?.data?.groups
    if (response?.status !== "SUCCESS" || command?.name !== "usage" || !Array.isArray(groups)) {
      throw new Error(invalidResponse)
    }

    const linesById = new Map()
    for (const group of groups) {
      if (!Array.isArray(group?.buckets)) throw new Error(invalidResponse)
      for (const bucket of group.buckets) {
        if (typeof bucket?.id !== "string") throw new Error(invalidResponse)
        const metric = metrics.find(([id]) => id === bucket.id)
        if (!metric || bucket.disabled === true) continue

        const [id, label, window, periodDurationMs] = metric
        const remaining = bucket.remaining_fraction
        if (linesById.has(id) || bucket.window !== window ||
            (bucket.disabled != null && typeof bucket.disabled !== "boolean") ||
            !Number.isFinite(remaining) || remaining < 0 || remaining > 1) {
          throw new Error(invalidResponse)
        }
        linesById.set(id, ctx.line.progress({
          label,
          used: 100 - remaining * 100,
          limit: 100,
          format: { kind: "percent" },
          resetsAt: resetTime(bucket.reset_time),
          periodDurationMs,
        }))
      }
    }

    const lines = metrics.flatMap(([id]) => linesById.has(id) ? [linesById.get(id)] : [])
    if (lines.length === 0) throw new Error(invalidResponse)
    return { lines }
  }

  globalThis.__openusage_plugin = { id: "antigravity", probe }
})()
