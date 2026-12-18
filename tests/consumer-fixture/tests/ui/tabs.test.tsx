import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

describe("Tabs consumer contract", () => {
  it("switches the active panel when a tab is selected", async () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList aria-label="Account sections"><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="security">Security</TabsTrigger></TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="security">Security panel</TabsContent>
      </Tabs>
    );
    await userEvent.click(screen.getByRole("tab", { name: "Security" }));
    expect(screen.getByRole("tabpanel").textContent).toContain("Security panel");
    expect(screen.getByRole("tab", { name: "Security" }).getAttribute("aria-selected")).toBe("true");
  });
});
