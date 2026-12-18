import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

describe("RadioGroup consumer contract", () => {
  it("allows one option to be selected within the group", async () => {
    render(
      <RadioGroup defaultValue="monthly" aria-label="Billing cycle">
        <div><RadioGroupItem value="monthly" id="monthly" /><Label htmlFor="monthly">Monthly</Label></div>
        <div><RadioGroupItem value="annual" id="annual" /><Label htmlFor="annual">Annual</Label></div>
      </RadioGroup>
    );
    const annual = screen.getByRole("radio", { name: "Annual" });
    await userEvent.click(annual);
    expect(annual.getAttribute("aria-checked")).toBe("true");
  });
});
