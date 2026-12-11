import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ProviderDetailPage } from "@/pages/provider-detail"
import type { PluginDisplayState } from "@/lib/plugin-types"

describe("ProviderDetailPage", () => {
  it("shows not found when plugin missing", () => {
    render(<ProviderDetailPage plugin={null} displayMode="used" resetTimerDisplayMode="relative" />)
    expect(screen.getByText("Provider not found")).toBeInTheDocument()
  })

  it("renders ProviderCard with all scope when plugin present", async () => {
    render(
      <ProviderDetailPage
        displayMode="used"
        resetTimerDisplayMode="relative"
        plugin={{
          meta: { id: "a", name: "Alpha", iconUrl: "", lines: [] },
          data: { providerId: "a", displayName: "Alpha", iconUrl: "", lines: [] },
          loading: false,
          error: null,
          lastManualRefreshAt: null,
          lastUpdatedAt: null,
        }}
      />
    )
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0)
  })

  it("renders when plugin data is null (still shows provider name)", () => {
    render(
      <ProviderDetailPage
        displayMode="used"
        resetTimerDisplayMode="relative"
        plugin={{
          meta: { id: "a", name: "Alpha", iconUrl: "", lines: [] },
          data: null,
          loading: false,
          error: null,
          lastManualRefreshAt: null,
          lastUpdatedAt: null,
        }}
      />
    )
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0)
  })

  it("shows the Antigravity sign-in failure in the standard provider alert", () => {
    const plugin: PluginDisplayState = {
      meta: { id: "antigravity", name: "Antigravity", iconUrl: "", lines: [] },
      data: null,
      loading: false,
      error: "Not logged in. Run `agy` to sign in.",
    }
    const { rerender } = render(
      <ProviderDetailPage plugin={plugin} displayMode="used" resetTimerDisplayMode="relative" />
    )
    const alert = screen.getByRole("alert")
    expect(alert).toHaveClass("text-destructive")
    expect(alert).toHaveTextContent("Not logged in. Run agy to sign in.")

    rerender(
      <ProviderDetailPage
        plugin={{
          ...plugin,
          data: {
            providerId: "antigravity",
            displayName: "Antigravity",
            iconUrl: "",
            lines: [{ type: "progress", label: "Weekly", used: 42, limit: 100, format: { kind: "percent" } }],
          },
        }}
        displayMode="used"
        resetTimerDisplayMode="relative"
      />
    )
    expect(screen.getByText("Not logged in. Run `agy` to sign in.")).toHaveClass("truncate")
    expect(screen.getByText("Weekly")).toBeInTheDocument()
  })

  it("renders quick links when provided by plugin meta", () => {
    render(
      <ProviderDetailPage
        displayMode="used"
        resetTimerDisplayMode="relative"
        plugin={{
          meta: {
            id: "a",
            name: "Alpha",
            iconUrl: "",
            lines: [],
            links: [{ label: "Status", url: "https://status.example.com" }],
          },
          data: null,
          loading: false,
          error: null,
          lastManualRefreshAt: null,
          lastUpdatedAt: null,
        }}
      />
    )
    expect(screen.getByRole("button", { name: /status/i })).toBeInTheDocument()
  })
})
