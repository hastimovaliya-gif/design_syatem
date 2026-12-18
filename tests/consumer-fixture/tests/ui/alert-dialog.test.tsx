import { describe, expect, it } from "vitest";
import { render, screen, userEvent, waitFor } from "../helpers/test-utils";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

describe("AlertDialog consumer contract", () => {
  it("opens a labelled confirmation dialog and closes on cancel", async () => {
    render(
      <AlertDialog>
        <AlertDialogTrigger>Delete record</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete this record?</AlertDialogTitle>
          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          <AlertDialogCancel>Keep record</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete record" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete this record?" });
    expect(dialog).toBeTruthy();
    expect(screen.getByText("This action cannot be undone.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Keep record" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});
