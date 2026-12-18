import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

describe("Avatar consumer contract", () => {
  it("shows the fallback when no image is supplied", () => {
    render(
      <Avatar>
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
    );
    expect(screen.getByText("JD")).toBeTruthy();
  });
});
