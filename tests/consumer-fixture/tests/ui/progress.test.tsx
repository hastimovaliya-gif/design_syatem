import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";

describe("Progress consumer contract", () => {
  it("exposes the numeric value through the progressbar role", () => {
    render(<Progress value={40}><ProgressLabel>Upload progress</ProgressLabel><ProgressValue /></Progress>);
    const progress = screen.getByRole("progressbar", { name: "Upload progress" });
    expect(progress).toBeTruthy();
    expect(progress.getAttribute("aria-valuenow")).toBe("40");
  });
});
