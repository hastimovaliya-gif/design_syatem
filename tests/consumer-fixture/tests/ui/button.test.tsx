import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";

import { Button, buttonVariants } from "@/components/ui/button";
import { userEvent } from "../helpers/test-utils";

afterEach(() => {
    cleanup();
});

describe("Matrix UI registry-installed Button", () => {
    it("renders its default action and passes axe", async () => {
        render(<Button>Continue</Button>);

        expect(
            screen.getByRole("button", { name: "Continue" })
        ).toBeTruthy();

        const results = await axe.run(document.body);
        const violations = results.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => ({
                target: node.target,
                html: node.html,
                failureSummary: node.failureSummary
            }))
        }));

        expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
    });

    it("emits the click callback when activated", async () => {
        const onClick = vi.fn();
        render(<Button onClick={onClick}>Save changes</Button>);

        await userEvent.click(
            screen.getByRole("button", { name: "Save changes" })
        );

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("supports all canonical shadcn variants", () => {
        const variants = [
            ["default", "bg-primary"],
            ["secondary", "bg-secondary"],
            ["outline", "border-border"],
            ["ghost", "hover:bg-muted"],
            ["destructive", "bg-destructive/10"],
            ["link", "underline-offset-4"]
        ] as const;

        render(
            <>
                {variants.map(([variant]) => (
                    <Button key={variant} variant={variant}>
                        {variant}
                    </Button>
                ))}
            </>
        );

        for (const [variant, expectedClass] of variants) {
            const button = screen.getByRole("button", { name: variant });
            expect(button.className).toContain(expectedClass);
        }
    });

    it("supports all canonical sizes and expected control heights", () => {
        const sizes = [
            ["Extra small", "xs", "h-6", "24px"],
            ["Small", "sm", "h-8", "32px"],
            ["Default", "default", "h-9", "36px"],
            ["Large", "lg", "h-10", "40px"],
            ["Add extra small", "icon-xs", "size-6", "24px"],
            ["Add small", "icon-sm", "size-8", "32px"],
            ["Add", "icon", "size-9", "36px"],
            ["Add large", "icon-lg", "size-10", "40px"]
        ] as const;

        render(
            <>
                <Button size="xs">Extra small</Button>
                <Button size="sm">Small</Button>
                <Button size="default">Default</Button>
                <Button size="lg">Large</Button>
                <Button size="icon-xs" aria-label="Add extra small">+</Button>
                <Button size="icon-sm" aria-label="Add small">+</Button>
                <Button size="icon" aria-label="Add">+</Button>
                <Button size="icon-lg" aria-label="Add large">+</Button>
            </>
        );

        for (const [name, size, expectedClass, expectedHeight] of sizes) {
            const button = screen.getByRole("button", { name });

            expect(button.className).toContain(expectedClass);
            expect(button.className).toContain(size === "default" ? "h-9" : expectedClass);
            expect(getComputedStyle(button).height).toBe(expectedHeight);
        }
    });

    it("marks inline icons for direction-aware spacing", () => {
        render(
            <>
                <Button>
                    <span aria-hidden="true" data-icon="inline-start">+</span>
                    Add item
                </Button>
                <Button>
                    Continue
                    <span aria-hidden="true" data-icon="inline-end">→</span>
                </Button>
            </>
        );

        expect(
            screen.getByRole("button", { name: "Add item" })
                .querySelector('[data-icon="inline-start"]')
        ).toBeTruthy();

        expect(
            screen.getByRole("button", { name: "Continue" })
                .querySelector('[data-icon="inline-end"]')
        ).toBeTruthy();
    });

    it("exposes the Base UI disabled state", () => {
        render(<Button disabled>Unavailable</Button>);

        const button = screen.getByRole("button", { name: "Unavailable" });

        expect(button.hasAttribute("data-disabled")).toBe(true);
        expect(button.getAttribute("aria-busy")).toBeNull();
    });

    it("uses a semantic anchor for navigation styled with buttonVariants", () => {
        render(
            <a href="/docs" className={buttonVariants({ variant: "link" })}>
                Read component documentation
            </a>
        );

        expect(
            screen.getByRole("link", {
                name: "Read component documentation"
            }).tagName
        ).toBe("A");

        expect(
            screen.queryByRole("button", {
                name: "Read component documentation"
            })
        ).toBeNull();
    });

    it("keeps logical icon placement in an RTL context", () => {
        render(
            <div dir="rtl">
                <Button>
                    <span aria-hidden="true" data-icon="inline-start">→</span>
                    متابعة
                </Button>
            </div>
        );

        const button = screen.getByRole("button", { name: "متابعة" });

        expect(button.closest('[dir="rtl"]')).toBeTruthy();
        expect(
            button.querySelector('[data-icon="inline-start"]')
        ).toBeTruthy();
    });

    it("requires explicit submit semantics for form submission", () => {
        render(
            <form>
                <Button type="submit">Save changes</Button>
            </form>
        );

        expect(
            screen.getByRole("button", { name: "Save changes" })
                .getAttribute("type")
        ).toBe("submit");
    });
});
