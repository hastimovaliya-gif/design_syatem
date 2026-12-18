import { describe, expect, it } from "vitest";
import axe from "axe-core";
import { render, screen } from "../helpers/test-utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

describe("Consumer accessibility: form controls", () => {
  it("provides programmatic names and has no axe violations in the isolated form", async () => {
    const { container } = render(
      <form>
        <Label htmlFor="a11y-email">Email address</Label>
        <Input id="a11y-email" type="email" />
        <Checkbox id="a11y-updates" />
        <Label htmlFor="a11y-updates">Send me product updates</Label>
        <Button type="submit">Save preferences</Button>
      </form>
    );
    expect(screen.getByRole("textbox", { name: "Email address" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Send me product updates" })).toBeTruthy();
    const results = await axe.run(container);
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });
});
