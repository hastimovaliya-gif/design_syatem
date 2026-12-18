import { afterEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { composeStories } from "@storybook/react";

import * as ButtonStories from "../../../../storybook/stories/ui/button/button.stories";

const { Default } = composeStories(ButtonStories);
const documentRoot = document.documentElement;

afterEach(() => {
  cleanup();
  documentRoot.classList.remove("dark");
});

describe("CLI-installed Matrix UI theme behavior", () => {
  it("switches the installed semantic surface variables between light and dark modes", () => {
    documentRoot.classList.remove("dark");
    const lightBackground = getComputedStyle(documentRoot).getPropertyValue("--background").trim();

    documentRoot.classList.add("dark");
    const darkBackground = getComputedStyle(documentRoot).getPropertyValue("--background").trim();

    expect(lightBackground).not.toBe("");
    expect(darkBackground).not.toBe("");
    expect(darkBackground).not.toBe(lightBackground);
  });

  it("shows a keyboard focus indicator in both light and dark modes", async () => {
    for (const mode of ["light", "dark"] as const) {
      documentRoot.classList.toggle("dark", mode === "dark");
      await Default.run();

      const button = screen.getByRole("button", { name: "Continue" });
      expect(document.activeElement).not.toBe(button);

      const unfocusedShadow = getComputedStyle(button).boxShadow;
      await userEvent.tab();

      expect(document.activeElement).toBe(button);
      const focusedShadow = getComputedStyle(button).boxShadow;
      expect(focusedShadow).not.toBe(unfocusedShadow);

      cleanup();
    }
  });
});
