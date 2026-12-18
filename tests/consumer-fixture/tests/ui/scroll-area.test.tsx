import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

describe("ScrollArea consumer contract", () => {
  it("provides a viewport and optional scrollbar around long content", () => {
    const { container } = render(
      <ScrollArea className="h-24 w-40"><div>Scrollable content</div><ScrollBar orientation="vertical" /></ScrollArea>
    );
    expect(container.querySelector('[data-slot="scroll-area"]')).toBeTruthy();
    expect(container.querySelector('[data-slot="scroll-area-viewport"]')).toBeTruthy();
    expect(screen.getByText("Scrollable content")).toBeTruthy();
  });
});
