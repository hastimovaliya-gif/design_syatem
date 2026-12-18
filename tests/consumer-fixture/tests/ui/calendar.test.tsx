import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { Calendar } from "@/components/ui/calendar";

describe("Calendar consumer contract", () => {
  it("renders the requested month in single-date selection mode", () => {
    const { container } = render(
      <Calendar mode="single" defaultMonth={new Date(2026, 0, 1)} />
    );
    expect(container.querySelector('[data-slot="calendar"]')).toBeTruthy();
    expect(container.textContent).toContain("January 2026");
  });
});
