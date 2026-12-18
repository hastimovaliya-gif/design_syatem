import { describe, expect, it } from "vitest";
import { render, screen } from "../helpers/test-utils";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";

describe("Pagination consumer contract", () => {
  it("announces pagination and marks the active page", () => {
    const { container } = render(
      <Pagination>
        <PaginationContent>
          <PaginationItem><PaginationPrevious href="?page=1" /></PaginationItem>
          <PaginationItem><PaginationLink href="?page=2" isActive>2</PaginationLink></PaginationItem>
          <PaginationItem><PaginationNext href="?page=3" /></PaginationItem>
        </PaginationContent>
      </Pagination>
    );

    const activePage = container.querySelector<HTMLAnchorElement>(
      '[data-slot="pagination-link"][aria-current="page"]'
    );
    const nextPage = container.querySelector<HTMLAnchorElement>(
      '[data-slot="pagination-link"][aria-label="Go to next page"]'
    );

    expect(screen.getByRole("navigation", { name: "pagination" })).toBeTruthy();
    expect(activePage).not.toBeNull();
    expect(activePage?.tagName.toLowerCase()).toBe("a");
    expect(activePage?.getAttribute("href")).toBe("?page=2");
    expect(activePage?.getAttribute("aria-current")).toBe("page");
    expect(nextPage).not.toBeNull();
    expect(nextPage?.tagName.toLowerCase()).toBe("a");
    expect(nextPage?.getAttribute("href")).toBe("?page=3");
  });
});
