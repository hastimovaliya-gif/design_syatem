import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { createToastManager, Toaster } from "@/components/ui/toast";

describe("Toast consumer contract", () => {
  it("shows a manager-created notification in the consumer viewport", async () => {
    const toastManager = createToastManager();

    render(
      <>
        <Toaster toastManager={toastManager} timeout={0} />
        <button
          type="button"
          onClick={() => toastManager.add({
            title: "Changes saved",
            description: "Your profile is up to date.",
            timeout: 0,
          })}
        >
          Show save confirmation
        </button>
      </>
    );

    await userEvent.click(screen.getByRole("button", { name: "Show save confirmation" }));
    expect(await screen.findByText("Changes saved")).toBeTruthy();
    expect(screen.getByText("Your profile is up to date.")).toBeTruthy();
  });
});
