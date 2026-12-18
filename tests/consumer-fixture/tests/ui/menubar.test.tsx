import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "@/components/ui/menubar";

describe("Menubar consumer contract", () => {
  it("opens a menu from its menubar trigger and exposes commands", async () => {
    render(
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent><MenubarItem>New document</MenubarItem></MenubarContent>
        </MenubarMenu>
      </Menubar>
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    expect(await screen.findByRole("menuitem", { name: "New document" })).toBeTruthy();
  });
});
