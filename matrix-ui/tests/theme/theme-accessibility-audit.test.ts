import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  auditThemeAccessibility,
  calculateContrastRatio,
  parseCssColor
} from "../../scripts/theme-accessibility-audit.mjs";

const themeCss = readFileSync(
  new URL("../../tokens/theme.css", import.meta.url),
  "utf8"
);

describe("Matrix UI theme accessibility audit", () => {
  it("calculates the WCAG black-on-white reference ratio", () => {
    const ratio = calculateContrastRatio(
      parseCssColor("#000000"),
      parseCssColor("#ffffff")
    );

    expect(ratio).toBeCloseTo(21, 5);
  });

  it("calculates an in-gamut OKLCH color through the sRGB luminance formula", () => {
    const color = parseCssColor("oklch(0.6231 0.1880 259.8145)");
    const ratio = calculateContrastRatio(color, parseCssColor("oklch(1 0 0)"));

    expect(color.gamutMapped).toBe(false);
    expect(ratio).toBeCloseTo(3.68, 2);
  });

  it("maps out-of-sRGB OKLCH colors by reducing chroma instead of marking them unverified", () => {
    const color = parseCssColor("oklch(0.577 0.245 27.325)");

    expect(color.gamutMapped).toBe(true);
    expect(color.r).toBeGreaterThanOrEqual(0);
    expect(color.r).toBeLessThanOrEqual(1);
    expect(color.g).toBeGreaterThanOrEqual(0);
    expect(color.g).toBeLessThanOrEqual(1);
    expect(color.b).toBeGreaterThanOrEqual(0);
    expect(color.b).toBeLessThanOrEqual(1);
  });

  it("composites translucent foreground colors over an opaque surface", () => {
    const ratio = calculateContrastRatio(
      parseCssColor("rgb(0 0 0 / 50%)"),
      parseCssColor("#ffffff")
    );

    expect(ratio).toBeCloseTo(3.98, 2);
  });

  it("supports HSL colors emitted by compatible CSS exporters", () => {
    const ratio = calculateContrastRatio(
      parseCssColor("hsl(0 0% 0%)"),
      parseCssColor("hsl(0 0% 100%)")
    );

    expect(ratio).toBeCloseTo(21, 5);
  });

  it("evaluates the neutral theme in both modes", () => {
    const report = auditThemeAccessibility(themeCss);

    expect(report.textChecks.some((check) => check.mode === "Light")).toBe(true);
    expect(report.textChecks.some((check) => check.mode === "Dark")).toBe(true);
    expect(report.focusChecks.every((check) => check.category === "focus-indicator")).toBe(true);
    expect(report.chartChecks.every((check) => check.category === "graphical-object")).toBe(true);
  });

  it("reads the full outline opacity from the base-layer @apply utility", () => {
    const report = auditThemeAccessibility(themeCss);

    expect(report.focusOpacity.opacity).toBe(1);
    expect(report.focusOpacity.source).toBe("outline-ring");
    expect(report.focusChecks).toHaveLength(6);
    expect(report.focusChecks.every((check) => check.notes?.some((note) => note.includes("100% opacity")))).toBe(true);
  });

  it("uses the full-opacity focus-ring color configured by the base layer", () => {
    const report = auditThemeAccessibility(themeCss);
    const lightBackgroundCheck = report.focusChecks.find(
      (check) => check.mode === "Light" && check.pair === "Applied outline ring against background"
    );

    expect(lightBackgroundCheck).toBeDefined();
    expect(lightBackgroundCheck?.ratio).not.toBeNull();
    expect(lightBackgroundCheck?.ratio).toBeCloseTo(
      calculateContrastRatio(
        parseCssColor("oklch(0.52 0 0)"),
        parseCssColor("oklch(1 0 0)")
      ),
      5
    );
  });

  it("keeps component-boundary findings separate from automatic AA failures", () => {
    const report = auditThemeAccessibility(themeCss);

    expect(report.boundaryReviews.length).toBeGreaterThan(0);
    expect(report.requiredFailures.every((check) => check.category !== "boundary")).toBe(true);
  });

  it("treats both failed and unverified required checks as release findings", () => {
    const report = auditThemeAccessibility(themeCss);

    expect(report.requiredChecks.length).toBe(
      report.textChecks.length + report.focusChecks.length + report.chartChecks.length
    );
    expect(report.requiredFailures).toEqual(
      report.requiredChecks.filter((check) => check.status !== "PASS")
    );
    expect(report.confirmedFailures).toEqual(
      report.requiredChecks.filter((check) => check.status === "FAIL")
    );
    expect(report.unverifiedRequiredChecks).toEqual(
      report.requiredChecks.filter((check) => check.status === "UNVERIFIED")
    );
    expect(report.isAaReady).toBe(report.requiredFailures.length === 0);
  });

  it("reports gamut-mapped colors instead of rejecting valid OKLCH syntax", () => {
    const report = auditThemeAccessibility(themeCss);

    expect(report.gamutMappedChecks.length).toBeGreaterThan(0);
    expect(report.requiredChecks.some((check) => check.status === "UNVERIFIED")).toBe(false);
  });

  it("rejects unsupported CSS color expressions instead of guessing their contrast", () => {
    expect(() => parseCssColor("color-mix(in oklch, red, blue)")).toThrow(
      /Unsupported CSS color syntax/
    );
  });

  it("rejects contrast calculation over an unknown translucent background", () => {
    expect(() =>
      calculateContrastRatio(
        parseCssColor("rgb(0 0 0 / 50%)"),
        parseCssColor("rgb(255 255 255 / 50%)")
      )
    ).toThrow(/translucent background/);
  });
});
