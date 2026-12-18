import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { DirectionProvider, useDirection } from "@/components/ui/direction";

function DirectionProbe() {
  const direction = useDirection();
  return <span>Current direction: {direction}</span>;
}

describe("DirectionProvider consumer contract", () => {
  it("provides RTL direction to descendants", () => {
    render(<DirectionProvider direction="rtl"><DirectionProbe /></DirectionProvider>);
    expect(screen.getByText("Current direction: rtl")).toBeTruthy();
  });
});
