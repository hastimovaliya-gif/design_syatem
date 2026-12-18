import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "../helpers/test-utils";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";

describe("ContextMenu consumer contract", () => {
  it("opens its menu on the context-menu gesture", async () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger>Workspace canvas</ContextMenuTrigger>
        <ContextMenuContent><ContextMenuItem>Rename workspace</ContextMenuItem></ContextMenuContent>
      </ContextMenu>
    );
    fireEvent.contextMenu(screen.getByText("Workspace canvas"));
    expect(await screen.findByRole("menuitem", { name: "Rename workspace" })).toBeTruthy();
  });
});
