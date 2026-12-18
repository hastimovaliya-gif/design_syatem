import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

describe("NativeSelect consumer contract", () => {
  it("supports native option selection and value updates", async () => {
    render(
      <NativeSelect aria-label="Timezone" defaultValue="utc">
        <NativeSelectOption value="utc">UTC</NativeSelectOption>
        <NativeSelectOption value="ist">India Standard Time</NativeSelectOption>
      </NativeSelect>
    );
    const select = screen.getByRole("combobox", { name: "Timezone" });
    await userEvent.selectOptions(select, "ist");
    expect((select as HTMLSelectElement).value).toBe("ist");
  });
});
