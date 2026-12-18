import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

describe("Consumer accessibility: keyboard and status semantics", () => {
  it("exposes a named loading status and keyboard-operable tabs", async () => {
    render(
      <>
        <Spinner />
        <Tabs defaultValue="summary">
          <TabsList aria-label="Report sections">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          <TabsContent value="summary">Summary panel</TabsContent>
          <TabsContent value="activity">Activity panel</TabsContent>
        </Tabs>
      </>
    );
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
    const activity = screen.getByRole("tab", { name: "Activity" });
    activity.focus();
    await userEvent.keyboard("{ENTER}");
    expect(activity.getAttribute("aria-selected")).toBe("true");
  });
});
