import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import axe from "axe-core";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Exercise the theme installed into the consumer fixture by the shadcn CLI.
import "../../src/index.css";
import installedThemeCss from "../../src/index.css?raw";
import canonicalThemeCss from "../../../../matrix-ui/tokens/theme.css?raw";

type Rgba = {
    r: number;
    g: number;
    b: number;
    a: number;
};

const TEXT_PAIRS = [
    ["foreground", "background"],
    ["card-foreground", "card"],
    ["popover-foreground", "popover"],
    ["primary-foreground", "primary"],
    ["secondary-foreground", "secondary"],
    ["muted-foreground", "muted"],
    ["accent-foreground", "accent"],
    ["destructive-foreground", "destructive"],
    ["sidebar-foreground", "sidebar"],
    ["sidebar-primary-foreground", "sidebar-primary"],
    ["sidebar-accent-foreground", "sidebar-accent"],
    ["success-foreground", "success"],
    ["warning-foreground", "warning"]
] as const;

const CHART_TOKENS = [
    "chart-1",
    "chart-2",
    "chart-3",
    "chart-4",
    "chart-5"
] as const;

const THEME_VARIABLES = [
    "background", "foreground",
    "card", "card-foreground",
    "popover", "popover-foreground",
    "primary", "primary-foreground",
    "secondary", "secondary-foreground",
    "muted", "muted-foreground",
    "accent", "accent-foreground",
    "destructive", "destructive-foreground",
    "warning", "warning-foreground",
    "success", "success-foreground",
    "border", "input", "ring",
    "chart-1", "chart-2", "chart-3", "chart-4", "chart-5",
    "sidebar", "sidebar-foreground",
    "sidebar-primary", "sidebar-primary-foreground",
    "sidebar-accent", "sidebar-accent-foreground",
    "sidebar-border", "sidebar-ring"
] as const;

function cssBlock(source: string, selector: ":root" | ".dark"): string {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = source.match(
        new RegExp(`(?:^|\\n)\\s*${escapedSelector}\\s*\\{([\\s\\S]*?)\\n\\}`, "m")
    );

    if (!match) {
        throw new Error(`Theme stylesheet does not contain the ${selector} block.`);
    }

    return match[1];
}

function cssVariableValue(block: string, name: string): string {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = block.match(
        new RegExp(`(?:^|\\n)\\s*--${escapedName}\\s*:\\s*([^;]+);`)
    );

    if (!match) {
        throw new Error(`Theme stylesheet does not define --${name}.`);
    }

    return match[1].trim();
}

const WCAG_AA_TAGS = [
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
    "wcag22aa"
];

function tokenValue(name: string): string {
    const value = getComputedStyle(document.documentElement)
        .getPropertyValue(`--${name}`)
        .trim();

    if (!value) {
        throw new Error(`Theme token --${name} is not available in the browser.`);
    }

    return value;
}

/**
 * Let Chromium resolve OKLCH, color-mix and alpha syntax, then read the
 * browser-rendered sRGB pixel. This intentionally measures browser output,
 * unlike the Node-side static token audit.
 */
function browserColor(cssColor: string): Rgba {
    if (!CSS.supports("color", cssColor)) {
        throw new Error(`Chromium does not recognize CSS color: ${cssColor}`);
    }

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
        throw new Error("Canvas 2D is unavailable; browser color sampling cannot run.");
    }

    context.clearRect(0, 0, 1, 1);
    context.fillStyle = cssColor;
    context.fillRect(0, 0, 1, 1);

    const pixel = context.getImageData(0, 0, 1, 1).data;
    return {
        r: pixel[0],
        g: pixel[1],
        b: pixel[2],
        a: pixel[3] / 255
    };
}

function compositeOver(foreground: Rgba, background: Rgba): Rgba {
    const alpha = foreground.a + background.a * (1 - foreground.a);
    if (alpha === 0) {
        return { r: 0, g: 0, b: 0, a: 0 };
    }

    return {
        r: (
            foreground.r * foreground.a +
            background.r * background.a * (1 - foreground.a)
        ) / alpha,
        g: (
            foreground.g * foreground.a +
            background.g * background.a * (1 - foreground.a)
        ) / alpha,
        b: (
            foreground.b * foreground.a +
            background.b * background.a * (1 - foreground.a)
        ) / alpha,
        a: alpha
    };
}

function linearChannel(channel: number): number {
    const normalized = channel / 255;
    return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: Rgba): number {
    return (
        0.2126 * linearChannel(color.r) +
        0.7152 * linearChannel(color.g) +
        0.0722 * linearChannel(color.b)
    );
}

function contrastRatio(first: Rgba, second: Rgba): number {
    const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
    const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
    return (lighter + 0.05) / (darker + 0.05);
}

function tokenContrast(foregroundToken: string, backgroundToken: string): number {
    const background = browserColor(tokenValue(backgroundToken));
    const foreground = compositeOver(
        browserColor(tokenValue(foregroundToken)),
        background
    );
    return contrastRatio(foreground, background);
}

function focusRingColor(element: HTMLElement): Rgba {
    const elementStyle = getComputedStyle(element);
    const ringExpression = elementStyle.getPropertyValue("--tw-ring-color").trim();

    if (!ringExpression) {
        throw new Error(
            `Focused ${element.tagName.toLowerCase()} has no computed --tw-ring-color. ` +
            `Computed box-shadow: ${elementStyle.boxShadow}; ` +
            `outline: ${elementStyle.outlineStyle} ${elementStyle.outlineWidth} ${elementStyle.outlineColor}`
        );
    }

    // Inputs are void elements and cannot contain probe children. Append the
    // probe to the focused control's parent; the expression is copied from the
    // focused element so the sampled color remains the same.
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.position = "absolute";
    probe.style.inlineSize = "1px";
    probe.style.blockSize = "1px";
    probe.style.pointerEvents = "none";
    probe.style.visibility = "hidden";
    probe.style.backgroundColor = ringExpression;

    const probeHost = element.parentElement ?? document.body;
    probeHost.append(probe);

    try {
        const resolvedColor = getComputedStyle(probe).backgroundColor;
        return browserColor(resolvedColor);
    } finally {
        probe.remove();
    }
}

function setThemeMode(mode: "light" | "dark"): void {
    document.documentElement.classList.toggle("dark", mode === "dark");
}

afterEach(() => {
    cleanup();
    document.documentElement.classList.remove("dark");
});

describe("browser-rendered theme accessibility", () => {
    it("uses the CLI-installed fixture theme and matches the canonical neutral theme in both modes", () => {
        expect(installedThemeCss).toContain('@import "tailwindcss";');
        expect(installedThemeCss).toContain('@import "shadcn/tailwind.css";');

        for (const selector of [":root", ".dark"] as const) {
            const canonicalBlock = cssBlock(canonicalThemeCss, selector);
            const installedBlock = cssBlock(installedThemeCss, selector);

            if (selector === ":root") {
                expect(
                    cssVariableValue(installedBlock, "radius"),
                    "the installed base radius must match the canonical theme"
                ).toBe(cssVariableValue(canonicalBlock, "radius"));
            }

            for (const token of THEME_VARIABLES) {
                expect(
                    cssVariableValue(installedBlock, token),
                    `${selector} --${token} must match the canonical theme installed through the registry`
                ).toBe(cssVariableValue(canonicalBlock, token));
            }
        }
    });

    it("meets WCAG AA text contrast for semantic token pairs in light and dark modes", () => {
        for (const mode of ["light", "dark"] as const) {
            setThemeMode(mode);

            for (const [foreground, background] of TEXT_PAIRS) {
                const ratio = tokenContrast(foreground, background);
                expect.soft(
                    ratio,
                    `${mode}: --${foreground} on --${background} must be at least 4.5:1`
                ).toBeGreaterThanOrEqual(4.5);
            }
        }
    });

    it("meets 3:1 chart-token contrast against rendered background and card surfaces", () => {
        for (const mode of ["light", "dark"] as const) {
            setThemeMode(mode);

            const resolvedChartColors = CHART_TOKENS.map((token) =>
                browserColor(tokenValue(token))
            );
            const normalizedColors = resolvedChartColors.map(({ r, g, b }) =>
                `${Math.round(r)},${Math.round(g)},${Math.round(b)}`
            );

            expect(
                new Set(normalizedColors).size,
                `${mode}: chart tokens must not collapse to identical browser-rendered colors`
            ).toBe(CHART_TOKENS.length);

            for (const chartToken of CHART_TOKENS) {
                for (const surfaceToken of ["background", "card"] as const) {
                    const ratio = tokenContrast(chartToken, surfaceToken);
                    expect.soft(
                        ratio,
                        `${mode}: --${chartToken} against --${surfaceToken} must be at least 3:1`
                    ).toBeGreaterThanOrEqual(3);
                }
            }
        }
    });

    it("prints browser-resolved component-boundary contrast diagnostics without treating every border as a failure", () => {
        const diagnostics: Array<{
            mode: string;
            token: string;
            surface: string;
            ratio: number;
        }> = [];

        for (const mode of ["light", "dark"] as const) {
            setThemeMode(mode);

            for (const token of ["border", "input", "sidebar-border"] as const) {
                const surfaces = token === "sidebar-border"
                    ? ["sidebar"] as const
                    : token === "border"
                        ? ["background", "card", "popover"] as const
                        : ["background", "card"] as const;

                for (const surface of surfaces) {
                    const surfaceColor = browserColor(tokenValue(surface));
                    const boundaryColor = compositeOver(
                        browserColor(tokenValue(token)),
                        surfaceColor
                    );

                    diagnostics.push({
                        mode,
                        token,
                        surface,
                        ratio: Number(contrastRatio(boundaryColor, surfaceColor).toFixed(2))
                    });
                }
            }
        }

        console.info("[browser-theme-boundary-review]", JSON.stringify(diagnostics));
        expect(diagnostics).toHaveLength(12);
        expect(diagnostics.every((entry) => Number.isFinite(entry.ratio))).toBe(true);
    });

    it("keeps actual component keyboard focus rings at 3:1 or better on their adjacent surfaces", async () => {
        for (const mode of ["light", "dark"] as const) {
            setThemeMode(mode);

            render(
                <main className="grid gap-4 bg-background p-8 text-foreground">
                    <section
                        data-focus-surface="background"
                        className="rounded-md bg-background p-4"
                    >
                        <Button>Default action</Button>
                    </section>
                    <section
                        data-focus-surface="background"
                        className="rounded-md bg-background p-4"
                    >
                        <Button variant="destructive">Delete record</Button>
                    </section>
                    <section
                        data-focus-surface="card"
                        className="rounded-md bg-card p-4"
                    >
                        <Button variant="outline">Open details</Button>
                    </section>
                    <section
                        data-focus-surface="background"
                        className="grid gap-2 rounded-md bg-background p-4"
                    >
                        <label htmlFor={`browser-focus-name-${mode}`}>Name</label>
                        <Input id={`browser-focus-name-${mode}`} />
                    </section>
                    <section
                        data-focus-surface="background"
                        className="grid gap-2 rounded-md bg-background p-4"
                    >
                        <label htmlFor={`browser-focus-invalid-${mode}`}>Invalid name</label>
                        <Input id={`browser-focus-invalid-${mode}`} aria-invalid="true" />
                    </section>
                </main>
            );

            const cases = [
                { name: "Default action", role: "button", surface: "background" },
                { name: "Delete record", role: "button", surface: "background" },
                { name: "Open details", role: "button", surface: "card" },
                { name: "Name", role: "textbox", surface: "background" },
                { name: "Invalid name", role: "textbox", surface: "background" }
            ] as const;

            for (const testCase of cases) {
                await userEvent.tab();

                const control = testCase.role === "button"
                    ? screen.getByRole("button", { name: testCase.name })
                    : screen.getByRole("textbox", { name: testCase.name });
                const element = control as HTMLElement;
                expect(document.activeElement).toBe(element);
                expect(element.matches(":focus-visible")).toBe(true);

                const controlStyle = getComputedStyle(element);
                expect(
                    controlStyle.boxShadow !== "none" ||
                    (controlStyle.outlineStyle !== "none" &&
                        Number.parseFloat(controlStyle.outlineWidth) > 0),
                    `${mode}: ${testCase.name} must render a visible keyboard focus indicator`
                ).toBe(true);

                const ring = focusRingColor(element);
                const surface = browserColor(tokenValue(testCase.surface));
                const visibleRing = compositeOver(ring, surface);
                const ratio = contrastRatio(visibleRing, surface);

                console.info(
                    `[browser-focus-ring] ${mode} / ${testCase.name} / ${testCase.surface}: ${ratio.toFixed(2)}:1`
                );

                expect.soft(
                    ratio,
                    `${mode}: ${testCase.name} focus ring against ${testCase.surface} must be at least 3:1`
                ).toBeGreaterThanOrEqual(3);
            }

            cleanup();
        }
    });

    it("has no axe WCAG A/AA violations in a rendered light and dark form surface", async () => {
        for (const mode of ["light", "dark"] as const) {
            setThemeMode(mode);

            const { container } = render(
                <main className="grid max-w-xl gap-4 rounded-lg bg-card p-6 text-card-foreground">
                    <h1 className="text-lg font-semibold">Profile settings</h1>
                    <div className="grid gap-2">
                        <label htmlFor="browser-a11y-display-name">Display name</label>
                        <Input
                            id="browser-a11y-display-name"
                            name="displayName"
                            autoComplete="name"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button">Save changes</Button>
                        <Button type="button" variant="destructive">
                            Delete profile
                        </Button>
                    </div>
                </main>
            );

            const results = await axe.run(container, {
                runOnly: {
                    type: "tag",
                    values: WCAG_AA_TAGS
                }
            });

            const violations = results.violations.map((violation) => ({
                id: violation.id,
                impact: violation.impact,
                help: violation.help,
                nodes: violation.nodes.map((node) => ({
                    target: node.target,
                    html: node.html,
                    failureSummary: node.failureSummary
                }))
            }));

            expect(
                violations,
                `${mode} mode axe violations:\n${JSON.stringify(violations, null, 2)}`
            ).toEqual([]);

            cleanup();
        }
    });
});
