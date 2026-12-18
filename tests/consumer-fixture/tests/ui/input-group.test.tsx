import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

describe("InputGroup consumer contract", () => {
  it("keeps the addon and input control in one group", () => {
    const { container } = render(
      <InputGroup>
        <InputGroupAddon>https://</InputGroupAddon>
        <InputGroupInput aria-label="Website" placeholder="example.com" />
      </InputGroup>
    );
    expect(container.querySelector('[data-slot="input-group"]')).toBeTruthy();
    expect(screen.getByText("https://")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Website" })).toBeTruthy();
  });
});
