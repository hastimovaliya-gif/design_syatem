import { readFileSync } from "node:fs";

import postcss from "postcss";
import type { Root, Rule } from "postcss";
import { describe, expect, it } from "vitest";

import { validateThemeCss } from "../../scripts/theme-css-contract.mjs";

const themeCss = readFileSync(new URL("../../tokens/theme.css", import.meta.url), "utf8");

function parseThemeCss(css = themeCss): Root {
  return postcss.parse(css, { from: "theme.css" });
}

function findRule(root: Root, selector: string): Rule {
  const rule = root.nodes.find(
    (node) => node.type === "rule" && node.selector.trim() === selector
  );

  if (!rule || rule.type !== "rule") {
    throw new Error(`Test fixture is missing ${selector}.`);
  }

  return rule;
}

describe("Matrix UI shadcn theme CSS contract", () => {
  it("accepts the neutral theme when it follows the shadcn CSS contract", () => {
    expect(() => validateThemeCss(parseThemeCss())).not.toThrow();
  });

  it("requires exactly one dark-mode block", () => {
    const root = parseThemeCss();
    findRule(root, ".dark").remove();

    expect(() => validateThemeCss(root)).toThrow(/exactly one top-level \.dark block/);
  });

  it("requires core semantic variables in the light theme", () => {
    const root = parseThemeCss();
    findRule(root, ":root").walkDecls("--primary-foreground", (decl) => {
      decl.remove();
    });

    expect(() => validateThemeCss(root)).toThrow(
      /Light theme \(:root\) is missing required semantic token --primary-foreground/
    );
  });

  it("requires core semantic variables in the dark theme", () => {
    const root = parseThemeCss();
    findRule(root, ".dark").walkDecls("--primary-foreground", (decl) => {
      decl.remove();
    });

    expect(() => validateThemeCss(root)).toThrow(
      /Dark theme \(\.dark\) is missing required semantic token --primary-foreground/
    );
  });

  it("requires the matching Tailwind color mapping for each core semantic token", () => {
    const root = parseThemeCss();
    const theme = root.nodes.find(
      (node) => node.type === "atrule" && node.name === "theme" && node.params.trim() === "inline"
    );

    if (!theme || theme.type !== "atrule") {
      throw new Error("Test fixture is missing @theme inline.");
    }
    theme.walkDecls("--color-primary", (decl) => {
      decl.remove();
    });

    expect(() => validateThemeCss(root)).toThrow(/missing required Tailwind mapping --color-primary/);
  });

  it("requires every mapped Tailwind color variable in both color modes", () => {
    const root = parseThemeCss();
    findRule(root, ".dark").walkDecls("--chart-1", (decl) => {
      decl.remove();
    });

    expect(() => validateThemeCss(root)).toThrow(
      /--color-chart-1 references --chart-1, which is missing from \.dark/
    );
  });

  it("rejects duplicate custom-property declarations in a theme block", () => {
    const root = parseThemeCss();
    findRule(root, ":root").append({ prop: "--background", value: "white" });

    expect(() => validateThemeCss(root)).toThrow(/:root declares --background more than once/);
  });

  it("requires the documented shadcn base-radius scale", () => {
    const root = parseThemeCss();
    const theme = root.nodes.find(
      (node) => node.type === "atrule" && node.name === "theme" && node.params.trim() === "inline"
    );

    if (!theme || theme.type !== "atrule") {
      throw new Error("Test fixture is missing @theme inline.");
    }
    theme.walkDecls("--radius-sm", (decl) => {
      decl.value = "calc(var(--radius) - 4px)";
    });

    expect(() => validateThemeCss(root)).toThrow(
      /--radius-sm must use the shadcn base-radius mapping/
    );
  });
});
