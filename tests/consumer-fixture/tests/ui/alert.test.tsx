import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

describe("Alert consumer contract", () => {
  it("exposes an alert landmark with its title and description", () => {
    render(
      <Alert>
        <AlertTitle>Connection restored</AlertTitle>
        <AlertDescription>Your changes are synced.</AlertDescription>
      </Alert>
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Connection restored")).toBeTruthy();
    expect(screen.getByText("Your changes are synced.")).toBeTruthy();
  });
});
