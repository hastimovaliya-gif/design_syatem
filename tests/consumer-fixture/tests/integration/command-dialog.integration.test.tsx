import { describe, expect, it } from "vitest";
import { useState } from "react";
import { render, screen, userEvent, waitFor } from "../helpers/test-utils";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

function WorkspaceActions() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger>Workspace actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => setOpen(true)}>Edit workspace</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Edit workspace</DialogTitle>
          <p>Workspace settings form</p>
          <DialogClose>Close editor</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}

describe("Consumer integration: command menu to dialog", () => {
  it("opens the correct dialog from a menu command and closes it", async () => {
    render(<WorkspaceActions />);
    await userEvent.click(screen.getByRole("button", { name: "Workspace actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit workspace" }));
    expect(await screen.findByRole("dialog", { name: "Edit workspace" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close editor" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
