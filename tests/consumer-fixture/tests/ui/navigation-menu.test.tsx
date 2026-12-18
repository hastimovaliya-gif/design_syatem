import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu";

describe("NavigationMenu consumer contract", () => {
  it("reveals a menu panel from its navigation trigger", async () => {
    render(
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
            <NavigationMenuContent><a href="/analytics">Analytics</a></NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    );
    await userEvent.click(screen.getByRole("button", { name: "Products" }));
    expect(await screen.findByRole("link", { name: "Analytics" })).toBeTruthy();
  });
});
