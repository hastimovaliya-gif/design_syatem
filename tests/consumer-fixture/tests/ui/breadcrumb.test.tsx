import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb";

describe("Breadcrumb consumer contract", () => {
  it("provides a labelled navigation landmark and current-page semantics", () => {
    render(
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="/workspace">Workspace</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbItem><BreadcrumbPage>Members</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    );
    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Workspace" })).toBeTruthy();
    expect(screen.getByText("Members").getAttribute("aria-current")).toBe("page");
  });
});
