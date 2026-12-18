import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Bubble, BubbleContent, BubbleGroup } from "@/components/ui/bubble";
import { Message, MessageContent, MessageGroup, MessageHeader } from "@/components/ui/message";
import { MessageScroller, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";

describe("Consumer integration: conversation thread", () => {
  it("renders a scrolled thread with message metadata and bubble content", () => {
    const { container } = render(
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem>
                <MessageGroup>
                  <Message><MessageHeader>Support</MessageHeader><MessageContent><BubbleGroup><Bubble><BubbleContent>Your request is received.</BubbleContent></Bubble></BubbleGroup></MessageContent></Message>
                </MessageGroup>
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    );
    expect(container.querySelector('[data-slot="message-scroller-viewport"]')).toBeTruthy();
    expect(container.querySelector('[data-slot="message"]')).toBeTruthy();
    expect(screen.getByText("Support")).toBeTruthy();
    expect(screen.getByText("Your request is received.")).toBeTruthy();
  });
});
