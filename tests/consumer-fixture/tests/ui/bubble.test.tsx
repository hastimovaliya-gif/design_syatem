import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Bubble, BubbleContent, BubbleGroup } from "@/components/ui/bubble";

describe("Bubble consumer contract", () => {
  it("renders a message bubble with alignment and variant metadata", () => {
    const { container } = render(
      <BubbleGroup>
        <Bubble align="end" variant="secondary">
          <BubbleContent>Thanks, received.</BubbleContent>
        </Bubble>
      </BubbleGroup>
    );
    const bubble = container.querySelector('[data-slot="bubble"]');
    expect(bubble?.getAttribute("data-align")).toBe("end");
    expect(bubble?.getAttribute("data-variant")).toBe("secondary");
    expect(screen.getByText("Thanks, received.")).toBeTruthy();
  });
});
