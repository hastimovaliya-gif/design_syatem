import { describe, expect, it, vi } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Checkbox } from "@/components/ui/checkbox";

describe("Checkbox consumer contract", () => {
  it("toggles its checked state and reports the new boolean value", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="Accept terms" onCheckedChange={onCheckedChange} />);

    const checkbox = screen.getByRole("checkbox", { name: "Accept terms" });
    expect(checkbox.getAttribute("aria-checked")).toBe("false");

    await userEvent.click(checkbox);

    expect(checkbox.getAttribute("aria-checked")).toBe("true");
    expect(onCheckedChange).toHaveBeenCalled();
    expect(onCheckedChange.mock.calls[0]?.[0]).toBe(true);
  });
});
