import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Label } from "@/components/ui/label";

describe("Label consumer contract", () => {
  it("associates its visible text with the form control", () => {
    render(<><Label htmlFor="team-name">Team name</Label><input id="team-name" /></>);
    expect(screen.getByLabelText("Team name")).toBeTruthy();
  });
});
