import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { AspectRatio } from "@/components/ui/aspect-ratio";

describe("AspectRatio consumer contract", () => {
  it("forwards its ratio to the CSS custom property", () => {
    const { container } = render(<AspectRatio ratio={16 / 9}>Preview</AspectRatio>);
    const frame = container.querySelector('[data-slot="aspect-ratio"]') as HTMLElement;
    expect(frame).toBeTruthy();
    expect(frame.style.getPropertyValue("--ratio")).toBe(String(16 / 9));
    expect(frame.textContent).toContain("Preview");
  });
});
