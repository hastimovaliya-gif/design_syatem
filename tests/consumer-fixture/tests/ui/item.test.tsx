import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";

describe("Item consumer contract", () => {
  it("composes a titled item with supporting description", () => {
    const { container } = render(
      <Item>
        <ItemContent><ItemTitle>Deployment</ItemTitle><ItemDescription>Production environment</ItemDescription></ItemContent>
      </Item>
    );
    expect(container.querySelector('[data-slot="item"]')).toBeTruthy();
    expect(screen.getByText("Deployment")).toBeTruthy();
    expect(screen.getByText("Production environment")).toBeTruthy();
  });
});
