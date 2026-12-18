const REQUIRED_SEMANTIC_TOKENS = Object.freeze([
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring"
]);

const REQUIRED_RADIUS_MAPPINGS = Object.freeze({
  "--radius-sm": "calc(var(--radius) * 0.6)",
  "--radius-md": "calc(var(--radius) * 0.8)",
  "--radius-lg": "var(--radius)",
  "--radius-xl": "calc(var(--radius) * 1.4)",
  "--radius-2xl": "calc(var(--radius) * 1.8)",
  "--radius-3xl": "calc(var(--radius) * 2.2)",
  "--radius-4xl": "calc(var(--radius) * 2.6)"
});

function findSingleTopLevelNode(root, predicate, label) {
  const matches = root.nodes.filter(predicate);

  if (matches.length !== 1) {
    throw new Error(
      `Theme CSS must contain exactly one top-level ${label}; found ${matches.length}.`
    );
  }

  return matches[0];
}

function readDirectCustomProperties(node, label) {
  const properties = new Map();

  for (const child of node.nodes ?? []) {
    if (child.type !== "decl" || !child.prop.startsWith("--")) continue;

    if (properties.has(child.prop)) {
      throw new Error(`${label} declares ${child.prop} more than once.`);
    }

    const value = child.value.trim();
    if (!value) {
      throw new Error(`${label} declares ${child.prop} with an empty value.`);
    }

    properties.set(child.prop, value);
  }

  if (properties.size === 0) {
    throw new Error(`${label} does not contain any direct CSS custom properties.`);
  }

  return properties;
}

function normalizeCssExpression(value) {
  return value.replace(/\s+/g, "");
}

function assertRequiredSemanticTokens(lightProperties, darkProperties, themeProperties) {
  for (const token of REQUIRED_SEMANTIC_TOKENS) {
    const cssProperty = `--${token}`;
    const tailwindProperty = `--color-${token}`;
    const expectedMapping = `var(${cssProperty})`;

    if (!lightProperties.has(cssProperty)) {
      throw new Error(`Light theme (:root) is missing required semantic token ${cssProperty}.`);
    }

    if (!darkProperties.has(cssProperty)) {
      throw new Error(`Dark theme (.dark) is missing required semantic token ${cssProperty}.`);
    }

    const actualMapping = themeProperties.get(tailwindProperty);
    if (!actualMapping) {
      throw new Error(`@theme inline is missing required Tailwind mapping ${tailwindProperty}.`);
    }

    if (normalizeCssExpression(actualMapping) !== normalizeCssExpression(expectedMapping)) {
      throw new Error(
        `@theme inline mapping ${tailwindProperty} must be ${expectedMapping}; found ${actualMapping}.`
      );
    }
  }
}

function assertColorMappingsResolve(lightProperties, darkProperties, themeProperties) {
  for (const [tailwindProperty, value] of themeProperties) {
    if (!tailwindProperty.startsWith("--color-")) continue;

    const match = value.match(/^var\(\s*(--[a-zA-Z0-9_-]+)\s*\)$/);
    if (!match) {
      throw new Error(
        `Tailwind color mapping ${tailwindProperty} must reference one semantic CSS variable with var(--token); found ${value}.`
      );
    }

    const semanticProperty = match[1];
    if (!lightProperties.has(semanticProperty)) {
      throw new Error(
        `Tailwind color mapping ${tailwindProperty} references ${semanticProperty}, which is missing from :root.`
      );
    }

    if (!darkProperties.has(semanticProperty)) {
      throw new Error(
        `Tailwind color mapping ${tailwindProperty} references ${semanticProperty}, which is missing from .dark.`
      );
    }
  }
}

function assertRadiusScale(lightProperties, themeProperties) {
  if (!lightProperties.has("--radius")) {
    throw new Error("Light theme (:root) is missing the base radius token --radius.");
  }

  for (const [property, expectedValue] of Object.entries(REQUIRED_RADIUS_MAPPINGS)) {
    const actualValue = themeProperties.get(property);

    if (!actualValue) {
      throw new Error(`@theme inline is missing the shadcn radius mapping ${property}.`);
    }

    if (normalizeCssExpression(actualValue) !== normalizeCssExpression(expectedValue)) {
      throw new Error(
        `${property} must use the shadcn base-radius mapping ${expectedValue}; found ${actualValue}.`
      );
    }
  }
}

/**
 * Validate the shadcn/Tailwind v4 structure required by the Matrix UI theme registry.
 * This verifies CSS shape and semantic wiring only; it does not approve token values,
 * calculate contrast, or replace browser accessibility tests.
 *
 * @param {import("postcss").Root} root Parsed theme CSS root.
 * @returns {{ themeNode: import("postcss").AtRule, lightNode: import("postcss").Rule, darkNode: import("postcss").Rule }}
 */
export function validateThemeCss(root) {
  const themeNode = findSingleTopLevelNode(
    root,
    (node) => node.type === "atrule" && node.name === "theme" && node.params.trim() === "inline",
    "@theme inline block"
  );
  const lightNode = findSingleTopLevelNode(
    root,
    (node) => node.type === "rule" && node.selector.trim() === ":root",
    ":root block"
  );
  const darkNode = findSingleTopLevelNode(
    root,
    (node) => node.type === "rule" && node.selector.trim() === ".dark",
    ".dark block"
  );

  const themeProperties = readDirectCustomProperties(themeNode, "@theme inline");
  const lightProperties = readDirectCustomProperties(lightNode, ":root");
  const darkProperties = readDirectCustomProperties(darkNode, ".dark");

  assertRequiredSemanticTokens(lightProperties, darkProperties, themeProperties);
  assertColorMappingsResolve(lightProperties, darkProperties, themeProperties);
  assertRadiusScale(lightProperties, themeProperties);

  return { themeNode, lightNode, darkNode };
}
