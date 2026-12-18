import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

describe("Empty state consumer contract", () => {
  it("renders the empty-state title, explanation and action area", () => {
    const { container } = render(
      <Empty>
        <EmptyHeader><EmptyTitle>No projects yet</EmptyTitle><EmptyDescription>Create a project to get started.</EmptyDescription></EmptyHeader>
        <EmptyContent><button type="button">Create project</button></EmptyContent>
      </Empty>
    );
    expect(container.querySelector('[data-slot="empty"]')).toBeTruthy();
    expect(screen.getByText("No projects yet")).toBeTruthy();
    expect(screen.getByText("Create a project to get started.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create project" })).toBeTruthy();
  });
});
