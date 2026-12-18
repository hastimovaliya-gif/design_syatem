import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";

describe("ButtonGroup consumer contract", () => {
  it("groups related actions under one accessible group", () => {
    render(
      <ButtonGroup aria-label="Text formatting">
        <Button>Bold</Button>
        <Button>Italic</Button>
        <ButtonGroupText>Format</ButtonGroupText>
      </ButtonGroup>
    );
    expect(screen.getByRole("group", { name: "Text formatting" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bold" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Italic" })).toBeTruthy();
  });
});
