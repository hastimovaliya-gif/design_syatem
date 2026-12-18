import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

describe("Accordion consumer contract", () => {
  it("expands and collapses the selected panel from its trigger", async () => {
    render(
      <Accordion defaultValue={[]}>
        <AccordionItem value="shipping">
          <AccordionTrigger>Shipping details</AccordionTrigger>
          <AccordionContent>Orders ship within two business days.</AccordionContent>
        </AccordionItem>
      </Accordion>
    );

    const trigger = screen.getByRole("button", { name: "Shipping details" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Orders ship within two business days.")).toBeTruthy();
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
