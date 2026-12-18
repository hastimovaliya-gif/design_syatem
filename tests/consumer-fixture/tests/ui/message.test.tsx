import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Message, MessageContent, MessageFooter, MessageGroup, MessageHeader } from "@/components/ui/message";

describe("Message consumer contract", () => {
  it("composes message header, body and footer", () => {
    const { container } = render(
      <MessageGroup>
        <Message><MessageHeader>Assistant</MessageHeader><MessageContent>Here is the summary.</MessageContent><MessageFooter>Just now</MessageFooter></Message>
      </MessageGroup>
    );
    expect(container.querySelector('[data-slot="message"]')).toBeTruthy();
    expect(screen.getByText("Assistant")).toBeTruthy();
    expect(screen.getByText("Here is the summary.")).toBeTruthy();
    expect(screen.getByText("Just now")).toBeTruthy();
  });
});
