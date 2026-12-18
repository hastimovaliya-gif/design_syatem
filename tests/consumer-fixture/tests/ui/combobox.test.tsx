import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";

describe("Combobox consumer contract", () => {
  it("exposes selectable options when the list is open", () => {
    render(
      <Combobox open>
        <ComboboxInput aria-label="Choose a fruit" />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem value="apple">Apple</ComboboxItem>
            <ComboboxItem value="orange">Orange</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    );
    expect(screen.getByRole("combobox", { name: "Choose a fruit" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Apple" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Orange" })).toBeTruthy();
  });
});
