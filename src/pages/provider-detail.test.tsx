import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ProviderDetailPage } from "@/pages/provider-detail"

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

  it("explains the first manual refresh and replaces the hint with a real error", () => {
    const plugin = {
      meta: { id: "antigravity", name: "Antigravity", iconUrl: "", lines: [] },
      data: null,
      loading: false,
      error: null,
    }
    const onRetry = () => {}
    const { rerender } = render(
      <ProviderDetailPage plugin={plugin} onRetry={onRetry} displayMode="used" resetTimerDisplayMode="relative" />
    )
    expect(screen.getByRole("status")).toHaveTextContent("Use the refresh icon next to Antigravity to load usage.")
    expect(screen.getAllByRole("button")).toHaveLength(1)

    rerender(
      <ProviderDetailPage
        plugin={{ ...plugin, error: "Antigravity CLI couldn't read usage." }}
        onRetry={onRetry}
        displayMode="used"
        resetTimerDisplayMode="relative"
      />
    )
    expect(screen.queryByRole("status")).toBeNull()
    expect(screen.getByRole("alert")).toHaveTextContent("Antigravity CLI couldn't read usage.")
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
