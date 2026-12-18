import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

describe("Collapsible consumer contract", () => {
  it("reveals and hides its panel from the trigger", async () => {
    render(
      <Collapsible>
        <CollapsibleTrigger>Show details</CollapsibleTrigger>
        <CollapsibleContent>Additional details</CollapsibleContent>
      </Collapsible>
    );
    const trigger = screen.getByRole("button", { name: "Show details" });
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Additional details")).toBeTruthy();
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
