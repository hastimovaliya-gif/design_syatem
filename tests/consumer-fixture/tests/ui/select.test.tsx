import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const colorItems = [
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
];

describe("Select consumer contract", () => {
  it("opens its listbox and updates the selected label", async () => {
    render(
      <Select defaultValue="red" items={colorItems}>
        <SelectTrigger aria-label="Color"><SelectValue placeholder="Choose a color" /></SelectTrigger>
        <SelectContent><SelectItem value="red">Red</SelectItem><SelectItem value="blue">Blue</SelectItem></SelectContent>
      </Select>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Color" }));
    await userEvent.click(await screen.findByRole("option", { name: "Blue" }));
    expect(screen.getByRole("combobox", { name: "Color" }).textContent).toContain("Blue");
  });
});
