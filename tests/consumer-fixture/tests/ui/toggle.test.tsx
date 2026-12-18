import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Toggle } from "@/components/ui/toggle";

describe("Toggle consumer contract", () => {
  it("exposes and changes its pressed state", async () => {
    render(<Toggle aria-label="Pin item">Pin</Toggle>);
    const toggle = screen.getByRole("button", { name: "Pin item" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });
});
