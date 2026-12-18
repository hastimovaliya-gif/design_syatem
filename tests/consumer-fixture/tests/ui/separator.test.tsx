import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";

import { Separator } from "@/components/ui/separator";

import cssSource from "../../src/index.css?raw";

afterEach(() => cleanup());

describe("CLI-installed Matrix UI Separator", () => {
    it("retains shadcn Tailwind compatibility and renders a horizontal separator", async () => {
        expect(cssSource).toContain('@import "shadcn/tailwind.css";');

        render(<Separator />);

        const separator = screen.getByRole("separator");

        expect(separator.getAttribute("data-orientation")).toBe("horizontal");
        expect(getComputedStyle(separator).height).toBe("1px");

        const results = await axe.run(document.body);

        expect(
            results.violations.map((violation) => violation.id)
        ).toEqual([]);
    });

    it("renders a one-pixel vertical separator in a fixed-height layout", () => {
        render(
            <div className="flex h-16 gap-4">
                <span>Before</span>
                <Separator orientation="vertical" />
                <span>After</span>
            </div>
        );

        const separator = screen.getByRole("separator");

        expect(separator.getAttribute("data-orientation")).toBe("vertical");
        expect(separator.getAttribute("aria-orientation")).toBe("vertical");
        expect(screen.getByText("After")).toBeTruthy();
        expect(getComputedStyle(separator).width).toBe("1px");
        expect(getComputedStyle(separator).height).toBe("64px");
    });

    it("supports a visual-only separator without exposing it to assistive technology", () => {
        render(
            <Separator
                aria-hidden="true"
                data-testid="decorative-separator"
            />
        );

        const separator = screen.getByTestId("decorative-separator");

        expect(separator.getAttribute("aria-hidden")).toBe("true");
        expect(separator.getAttribute("data-slot")).toBe("separator");
        expect(screen.queryByRole("separator")).toBeNull();
    });

});
