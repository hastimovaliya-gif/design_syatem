import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

describe("Card consumer contract", () => {
  it("keeps header, content and footer in the card composition", () => {
    const { container } = render(
      <Card size="sm">
        <CardHeader><CardTitle>Account</CardTitle></CardHeader>
        <CardContent>Profile settings</CardContent>
        <CardFooter>Updated today</CardFooter>
      </Card>
    );
    expect(container.querySelector('[data-slot="card"]')?.getAttribute("data-size")).toBe("sm");
    expect(container.querySelector('[data-slot="card-header"]')).toBeTruthy();
    expect(container.querySelector('[data-slot="card-content"]')).toBeTruthy();
    expect(container.querySelector('[data-slot="card-footer"]')).toBeTruthy();
    expect(screen.getByText("Account")).toBeTruthy();
  });
});
