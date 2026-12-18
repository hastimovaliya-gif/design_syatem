import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

describe("Tooltip consumer contract", () => {
  it("renders the visual hint and keeps its trigger accessibly named", () => {
    render(
      <TooltipProvider delay={0}>
        <Tooltip open>
          <TooltipTrigger aria-label="Explains this setting">Help</TooltipTrigger>
          <TooltipContent>Explains this setting</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );

    // Base UI tooltips are visual-only popups and intentionally do not expose
    // role="tooltip" or aria-describedby. Keep critical naming on the trigger.
    expect(screen.getByRole("button", { name: "Explains this setting" })).toBeTruthy();
    expect(screen.getByText("Explains this setting")).toBeTruthy();
    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeTruthy();
  });
});
