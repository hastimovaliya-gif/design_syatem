import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { ChartContainer } from "@/components/ui/chart";

describe("ChartContainer consumer contract", () => {
  it("publishes a unique chart identifier and theme color token", () => {
    const { container } = render(
      <ChartContainer id="revenue" config={{ revenue: { label: "Revenue", color: "#2563eb" } }}>
        <div>Chart plot</div>
      </ChartContainer>
    );
    const chart = container.querySelector('[data-slot="chart"]');
    expect(chart?.getAttribute("data-chart")).toBe("chart-revenue");
    expect(container.textContent).toContain("Chart plot");
    expect(container.querySelector("style")?.textContent).toContain("--color-revenue: #2563eb");
  });
});
