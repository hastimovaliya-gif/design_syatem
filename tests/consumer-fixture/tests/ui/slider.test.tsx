import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Slider } from "@/components/ui/slider";

describe("Slider consumer contract", () => {
  it("exposes its initial range value in the labelled slider group", () => {
    render(<Slider aria-label="Volume" min={0} max={100} defaultValue={[35]} />);
    const sliderGroup = screen.getByRole("group", { name: "Volume" });
    const sliderInput = sliderGroup.querySelector<HTMLInputElement>('input[type="range"]');
    expect(sliderInput).toBeTruthy();
    expect(sliderInput?.value).toBe("35");
    expect(sliderInput?.getAttribute("aria-valuenow")).toBe("35");
  });
});
