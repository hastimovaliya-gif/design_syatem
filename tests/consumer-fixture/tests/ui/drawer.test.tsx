import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";

describe("Drawer consumer contract", () => {
  it("opens a labelled dialog surface from its trigger", async () => {
    render(
      <Drawer>
        <DrawerTrigger>Open details</DrawerTrigger>
        <DrawerContent><DrawerTitle>Record details</DrawerTitle><p>Drawer body</p></DrawerContent>
      </Drawer>
    );
    await userEvent.click(screen.getByRole("button", { name: "Open details" }));
    expect(await screen.findByRole("dialog", { name: "Record details" })).toBeTruthy();
    expect(screen.getByText("Drawer body")).toBeTruthy();
  });
});
