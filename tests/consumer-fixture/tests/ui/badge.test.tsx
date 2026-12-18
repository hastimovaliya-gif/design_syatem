import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Badge } from "@/components/ui/badge";

describe("Badge consumer contract", () => {
  it("renders its label and applies the requested visual variant", () => {
    const { container } = render(<Badge variant="secondary">In review</Badge>);
    const badge = container.querySelector('[data-slot="badge"]');
    expect(badge).toBeTruthy();
    expect(badge?.getAttribute("data-variant")).toBe("secondary");
    expect(screen.getByText("In review")).toBeTruthy();
  });
});
