import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp";

describe("InputOTP consumer contract", () => {
  it("renders the requested number of code slots and separator", () => {
    const { container } = render(
      <InputOTP maxLength={4} value="12">
        <InputOTPGroup>
          <InputOTPSlot index={0} /><InputOTPSlot index={1} />
          <InputOTPSeparator />
          <InputOTPSlot index={2} /><InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>
    );

    const slots = Array.from(
      container.querySelectorAll<HTMLElement>('[data-slot="input-otp-slot"]')
    );

    expect(slots).toHaveLength(4);
    expect(slots.map((slot) => slot.textContent ?? "").join("")).toBe("12");
    expect(container.querySelector('[data-slot="input-otp-separator"]')).toBeTruthy();
  });
});
