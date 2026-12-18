import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";

describe("Marker consumer contract", () => {
  it("renders marker content and its optional icon slot", () => {
    const { container } = render(
      <Marker><MarkerIcon>•</MarkerIcon><MarkerContent>Current location</MarkerContent></Marker>
    );
    expect(container.querySelector('[data-slot="marker"]')).toBeTruthy();
    expect(screen.getByText("Current location")).toBeTruthy();
  });
});
