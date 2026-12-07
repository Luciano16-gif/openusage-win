import { describe, expect, it, vi } from "vitest"
import { makeCtx } from "../test-helpers.js"
import "./plugin.js"

const { probe } = globalThis.__openusage_plugin

function makeUsage(output) {
  const ctx = makeCtx()
  ctx.host.antigravityUsage = vi.fn(() => output)
  return ctx
}

describe("Antigravity CLI probe", () => {
  it("reads usage once and preserves the CLI sign-in error", () => {
    const ctx = makeUsage("")
    ctx.host.antigravityUsage.mockImplementation(() => {
      throw new Error("Sign in with agy in your terminal, then refresh.")
    })
    expect(() => probe(ctx)).toThrow("Sign in with agy in your terminal")
    expect(ctx.host.antigravityUsage).toHaveBeenCalledExactlyOnceWith()
    expect(ctx.host.http.request).not.toHaveBeenCalled()
  })

  it.each([
    "not json",
    '{"status":"ERROR","command":{"name":"usage","data":{"groups":[]}}}',
    '{"status":"SUCCESS","command":{"name":"other","data":{"groups":[]}}}',
    '{"status":"SUCCESS","command":{"name":"usage","data":{"groups":[]}}}',
    '{"status":"SUCCESS","command":{"name":"usage","data":{"groups":[{}]}}}',
  ])("rejects invalid or empty usage output", (output) => {
    expect(() => probe(makeUsage(output))).toThrow("Antigravity CLI returned invalid usage data")
  })
})
