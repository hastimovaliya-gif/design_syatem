import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceLine, TraceTitle } from "@/components/ui/trace";

describe("Trace consumer contract", () => {
  it("exposes step status and expands trace details", async () => {
    const { container } = render(
      <Trace>
        <TraceLine status="error"><TraceTitle>Build failed</TraceTitle></TraceLine>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>Show trace</TraceCollapsibleTrigger>
          <TraceCollapsibleContent>Stack trace details</TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    );
    expect(container.querySelector('[data-slot="trace-line"]')?.getAttribute("data-status")).toBe("error");
    await userEvent.click(screen.getByRole("button", { name: "Show trace" }));
    expect(screen.getByText("Stack trace details")).toBeTruthy();
  });
});
