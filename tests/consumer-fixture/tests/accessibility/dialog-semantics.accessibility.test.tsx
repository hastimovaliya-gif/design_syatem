import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

describe("Consumer accessibility: dialog semantics", () => {
  it("exposes a dialog with an accessible name and description", async () => {
    render(
      <Dialog>
        <DialogTrigger>Open accessible dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete project</DialogTitle>
          <DialogDescription>This removes the project from your workspace.</DialogDescription>
        </DialogContent>
      </Dialog>
    );
    await userEvent.click(screen.getByRole("button", { name: "Open accessible dialog" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete project" });
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("This removes the project from your workspace.")).toBeTruthy();
  });
});
