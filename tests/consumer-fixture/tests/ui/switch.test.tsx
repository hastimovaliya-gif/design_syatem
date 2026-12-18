import { describe, expect, it, vi } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Switch } from "@/components/ui/switch";

describe("Switch consumer contract", () => {
  it("toggles its checked state and emits the new value", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Enable notifications" onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole("switch", { name: "Enable notifications" });
    await userEvent.click(control);
    expect(control.getAttribute("aria-checked")).toBe("true");
    expect(onCheckedChange).toHaveBeenCalled();
  });
});
