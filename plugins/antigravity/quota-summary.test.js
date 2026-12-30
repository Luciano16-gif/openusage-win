import manifest from "./plugin.json"
import { describe, expect, it, vi } from "vitest"
import { makeCtx } from "../test-helpers.js"
import "./plugin.js"

const { probe } = globalThis.__openusage_plugin

function makeUsage(output) {
  const ctx = makeCtx()
  ctx.host.antigravityUsage = vi.fn(() => output)
  return ctx
}

const session = { id: "gemini-5h", window: "5h", remaining_fraction: 0.75 }

function readBuckets(...buckets) {
  const groups = buckets.map((bucket) => ({ buckets: [bucket] }))
  const ctx = makeUsage(JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups } } }))
  return probe(ctx).lines
}

describe("Antigravity CLI quotas", () => {
  it("keeps exhausted Claude Weekly in Overview when the five-hour bucket is disabled", () => {
    const lines = readBuckets(
      { id: "3p-5h", disabled: true },
      { id: "3p-weekly", window: "weekly", remaining_fraction: 0 },
    )
    const overview = manifest.lines.filter(line => line.scope === "overview")
    expect(lines.filter(line => overview.some(row => row.label === line.label)))
      .toMatchObject([{ label: "Claude Weekly", used: 100, limit: 100 }])
  })

  it("maps CLI buckets to the existing rows, in order", () => {
    const reset = "2026-12-07T01:02:03.123Z"
    const lines = readBuckets(
      { id: "3p-weekly", window: "weekly", remaining_fraction: 0.25 },
      { id: "3p-5h", window: "5h", remaining_fraction: 0.5, reset_time: reset },
      { id: "gemini-argon-wtu-weekly", window: "weekly", remaining_fraction: 1 },
      { id: "gemini-weekly", window: "weekly", remaining_fraction: 0 },
      { ...session, reset_time: "1970-01-01T00:00:00Z" },
      { id: "future", remaining_fraction: "unknown" },
      { id: "3p-weekly", disabled: true },
    )

    expect(lines.map(({ label, used, periodDurationMs, resetsAt }) => [label, used, periodDurationMs, resetsAt]))
      .toEqual([
        ["Session", 25, 18_000_000, undefined],
        ["Weekly", 100, 604_800_000, undefined],
        ["Argon Weekly", 0, 604_800_000, undefined],
        ["Claude", 50, 18_000_000, reset],
        ["Claude Weekly", 75, 604_800_000, undefined],
      ])
  })

  it("accepts a partial quota response with a fractional reset and offset", () => {
    const reset = "2028-02-29T03:02:03.123456+02:00"
    expect(readBuckets({ ...session, reset_time: reset })).toMatchObject([{ label: "Session", resetsAt: reset }])
  })

  it.each([
    { window: "weekly" },
    { remaining_fraction: true },
    { remaining_fraction: 1.01 },
    { remaining_fraction: -0.01 },
    { reset_time: "2026-02-30T01:00:00Z" },
    { reset_time: "2026-12-07T01:00:00" },
  ])("rejects malformed known buckets", (changes) => {
    expect(() => readBuckets({ ...session, ...changes })).toThrow("invalid usage data")
  })

  it("rejects duplicate enabled buckets", () => {
    expect(() => readBuckets(session, session)).toThrow("invalid usage data")
  })
})
