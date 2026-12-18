import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

describe("Sheet consumer contract", () => {
  it("opens a labelled side panel from the trigger", async () => {
    render(
      <Sheet>
        <SheetTrigger>Open filters</SheetTrigger>
        <SheetContent side="right"><SheetTitle>Filters</SheetTitle><SheetDescription>Refine the results.</SheetDescription></SheetContent>
      </Sheet>
    );
    await userEvent.click(screen.getByRole("button", { name: "Open filters" }));
    expect(await screen.findByRole("dialog", { name: "Filters" })).toBeTruthy();
    expect(screen.getByText("Refine the results.")).toBeTruthy();
  });
});
