import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Sidebar, SidebarContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

describe("Sidebar consumer contract", () => {
  it("renders navigation content and provides a working toggle", async () => {
    const { container } = render(
      <SidebarProvider defaultOpen>
        <Sidebar>
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem><SidebarMenuButton>Overview</SidebarMenuButton></SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
        </Sidebar>
        <main><SidebarTrigger aria-label="Toggle navigation" /></main>
      </SidebarProvider>
    );
    expect(screen.getByRole("button", { name: "Overview" })).toBeTruthy();
    const sidebar = container.querySelector('[data-slot="sidebar"]');
    expect(sidebar?.getAttribute("data-state")).toBe("expanded");

    await userEvent.click(screen.getByRole("button", { name: "Toggle navigation" }));
    expect(container.querySelector('[data-slot="sidebar"]')?.getAttribute("data-state")).toBe("collapsed");
  });
});
