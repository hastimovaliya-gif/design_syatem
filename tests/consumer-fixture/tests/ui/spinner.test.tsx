import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Spinner } from "@/components/ui/spinner";

describe("Spinner consumer contract", () => {
  it("announces its loading status to assistive technology", () => {
    render(<Spinner />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });
});
