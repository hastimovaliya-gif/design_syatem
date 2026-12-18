import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Input } from "@/components/ui/input";

describe("Input consumer contract", () => {
  it("accepts user text and forwards the updated value", async () => {
    render(<Input aria-label="Display name" />);
    const input = screen.getByRole("textbox", { name: "Display name" });
    await userEvent.type(input, "Vimal");
    expect((input as HTMLInputElement).value).toBe("Vimal");
  });
});
