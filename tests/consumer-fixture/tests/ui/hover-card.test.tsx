import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

describe("HoverCard consumer contract", () => {
  it("renders its preview content when controlled open", () => {
    render(
      <HoverCard open>
        <HoverCardTrigger>Profile link</HoverCardTrigger>
        <HoverCardContent><p>Profile preview</p></HoverCardContent>
      </HoverCard>
    );
    expect(screen.getByText("Profile link")).toBeTruthy();
    expect(screen.getByText("Profile preview")).toBeTruthy();
  });
});
