import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Textarea } from "@/components/ui/textarea";

describe("Textarea consumer contract", () => {
  it("accepts multi-line user input", async () => {
    render(<Textarea aria-label="Description" />);
    const textarea = screen.getByRole("textbox", { name: "Description" });
    await userEvent.type(textarea, "First line{Enter}Second line");
    expect((textarea as HTMLTextAreaElement).value).toBe("First line\nSecond line");
  });
});
