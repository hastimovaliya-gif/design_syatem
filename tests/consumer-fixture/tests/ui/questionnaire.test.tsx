import { describe, expect, it } from "vitest";
import { render, screen, userEvent } from "../helpers/test-utils";
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire";

const items = [
  {
    name: "source",
    required: true,
    prompt: "How did you hear about us?",
    description: "Select one option.",
    choices: [
      { value: "search", label: "Search engine" },
      { value: "referral", label: "Referral" },
    ],
  },
] as const;

describe("Questionnaire consumer contract", () => {
  it("renders its declared question and allows a required choice to be selected", async () => {
    const { container } = render(
      <Questionnaire items={items} onSubmit={(event) => event.preventDefault()}>
        <QuestionnaireProgress />
        <QuestionnaireItem name="source" required>
          <QuestionnaireTitle>How did you hear about us?</QuestionnaireTitle>
          <QuestionnaireDescription>Select one option.</QuestionnaireDescription>
          <QuestionnaireChoices>
            <QuestionnaireChoice value="search">Search engine</QuestionnaireChoice>
            <QuestionnaireChoice value="referral">Referral</QuestionnaireChoice>
          </QuestionnaireChoices>
        </QuestionnaireItem>
        <QuestionnaireActions>
          <QuestionnaireSubmit>Submit answer</QuestionnaireSubmit>
        </QuestionnaireActions>
      </Questionnaire>
    );

    expect(container.querySelector('[data-slot="questionnaire"]')).toBeTruthy();
    expect(screen.getByText("How did you hear about us?")).toBeTruthy();
    expect(screen.getByText("Select one option.")).toBeTruthy();

    const searchChoice = screen.getByText("Search engine");
    const choiceRoot = searchChoice.closest('[data-slot="questionnaire-choice"]');
    expect(choiceRoot).toBeTruthy();

    // The questionnaire choice input overlays its text label. Target the
    // actual input so Playwright does not report the overlay intercepting clicks.
    const searchInput = choiceRoot?.querySelector<HTMLInputElement>(
      'input[type="radio"][value="search"]'
    );
    expect(searchInput).toBeTruthy();
    await userEvent.click(searchInput!);
    expect(searchInput?.checked).toBe(true);
    expect(choiceRoot?.hasAttribute("data-checked")).toBe(true);
    expect(screen.getByRole("button", { name: "Submit answer" })).toBeTruthy();
  });
});
