import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

describe("ToggleGroup consumer contract", () => {
  it("keeps one item pressed in a single-selection group", async () => {
    render(
      <ToggleGroup defaultValue={["left"]} aria-label="Text alignment">
        <ToggleGroupItem value="left" aria-label="Align left">L</ToggleGroupItem>
        <ToggleGroupItem value="center" aria-label="Align center">C</ToggleGroupItem>
      </ToggleGroup>
    );
    const left = screen.getByRole("button", { name: "Align left" });
    const center = screen.getByRole("button", { name: "Align center" });
    expect(left.getAttribute("aria-pressed")).toBe("true");

    await userEvent.click(center);

    expect(center.getAttribute("aria-pressed")).toBe("true");
    expect(left.getAttribute("aria-pressed")).toBe("false");
  });
});
