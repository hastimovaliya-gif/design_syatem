import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { MessageScroller, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";

describe("MessageScroller consumer contract", () => {
  it("provides a scroll viewport containing independently keyed messages", () => {
    const { container } = render(
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem>First message</MessageScrollerItem>
              <MessageScrollerItem>Second message</MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    );
    expect(container.querySelector('[data-slot="message-scroller-viewport"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-slot="message-scroller-item"]')).toHaveLength(2);
    expect(screen.getByText("Second message")).toBeTruthy();
  });
});
