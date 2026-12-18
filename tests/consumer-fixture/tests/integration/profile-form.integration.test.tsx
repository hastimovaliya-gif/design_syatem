import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen, userEvent } from "../helpers/test-utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ProfileForm({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState("");
  const [consented, setConsented] = useState(false);
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave(name); }}>
      <Field>
        <FieldLabel htmlFor="profile-name">Display name</FieldLabel>
        <Input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <div>
        <Checkbox id="profile-consent" checked={consented} onCheckedChange={(checked) => setConsented(checked === true)} />
        <Label htmlFor="profile-consent">I agree to the profile terms</Label>
      </div>
      <Button type="submit" disabled={!name.trim() || !consented}>Save profile</Button>
    </form>
  );
}

describe("Consumer integration: profile form", () => {
  it("combines Field, Input, Checkbox and Button into a valid submit flow", async () => {
    const onSave = vi.fn();
    render(<ProfileForm onSave={onSave} />);
    const submit = screen.getByRole("button", { name: "Save profile" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(screen.getByRole("textbox", { name: "Display name" }), "Alex Morgan");
    await userEvent.click(screen.getByRole("checkbox", { name: "I agree to the profile terms" }));
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(submit);
    expect(onSave).toHaveBeenCalledWith("Alex Morgan");
  });
});
