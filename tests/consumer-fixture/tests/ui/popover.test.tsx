import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";

describe("Popover consumer contract", () => {
  it("renders an accessible popover panel when open", () => {
    render(
      <Popover open>
        <PopoverTrigger>Show information</PopoverTrigger>
        <PopoverContent><PopoverTitle>Information</PopoverTitle><PopoverDescription>Details about this item.</PopoverDescription></PopoverContent>
      </Popover>
    );
    expect(screen.getByRole("button", { name: "Show information" })).toBeTruthy();
    expect(screen.getByText("Information")).toBeTruthy();
    expect(screen.getByText("Details about this item.")).toBeTruthy();
  });
});
