import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

describe("Kbd consumer contract", () => {
  it("renders keyboard shortcuts as grouped key labels", () => {
    render(<KbdGroup><Kbd>Ctrl</Kbd><Kbd>K</Kbd></KbdGroup>);
    expect(screen.getByText("Ctrl")).toBeTruthy();
    expect(screen.getByText("K")).toBeTruthy();
  });
});
