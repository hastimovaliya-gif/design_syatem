import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

describe("Field consumer contract", () => {
  it("groups a labelled control with description and validation feedback", () => {
    render(
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="account-email">Email address</FieldLabel>
          <Input id="account-email" aria-describedby="account-email-help" aria-invalid="true" />
          <FieldDescription id="account-email-help">Use your work email.</FieldDescription>
          <FieldError>Enter a valid email address.</FieldError>
        </Field>
      </FieldGroup>
    );
    expect(screen.getByRole("group")).toBeTruthy();
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.getByText("Use your work email.")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
