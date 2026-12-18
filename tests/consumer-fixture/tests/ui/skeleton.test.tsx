import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { Skeleton } from "@/components/ui/skeleton";

describe("Skeleton consumer contract", () => {
  it("renders a placeholder element without introducing interactive semantics", () => {
    const { container } = render(<Skeleton aria-hidden="true" className="h-4 w-32" />);
    const skeleton = container.querySelector('[data-slot="skeleton"]');
    expect(skeleton).toBeTruthy();
    expect(skeleton?.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton?.tagName.toLowerCase()).toBe("div");
  });
});
