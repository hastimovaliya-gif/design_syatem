import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Attachment, AttachmentContent, AttachmentDescription, AttachmentTitle } from "@/components/ui/attachment";

describe("Attachment consumer contract", () => {
  it("exposes upload state and structured file metadata", () => {
    const { container } = render(
      <Attachment state="error" orientation="vertical">
        <AttachmentContent>
          <AttachmentTitle>invoice.pdf</AttachmentTitle>
          <AttachmentDescription>Upload failed</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
    );
    const attachment = container.querySelector('[data-slot="attachment"]');
    expect(attachment?.getAttribute("data-state")).toBe("error");
    expect(attachment?.getAttribute("data-orientation")).toBe("vertical");
    expect(screen.getByText("invoice.pdf")).toBeTruthy();
    expect(screen.getByText("Upload failed")).toBeTruthy();
  });
});
