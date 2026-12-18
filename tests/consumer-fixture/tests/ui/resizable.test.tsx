import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

describe("Resizable consumer contract", () => {
  it("renders two panels and an accessible resize separator", () => {
    const { container } = render(
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize={40}><div>Navigation panel</div></ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={60}><div>Content panel</div></ResizablePanel>
      </ResizablePanelGroup>
    );
    expect(container.querySelectorAll('[data-slot="resizable-panel"]')).toHaveLength(2);
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(screen.getByText("Content panel")).toBeTruthy();
  });
});
