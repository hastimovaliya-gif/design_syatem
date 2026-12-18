import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageDir = path.resolve(scriptDir, "..");
const themePath = path.join(packageDir, "tokens/theme.css");

const TEXT_PAIRS = Object.freeze([
  ["Foreground on background", "foreground", "background"],
  ["Card foreground on card", "card-foreground", "card"],
  ["Popover foreground on popover", "popover-foreground", "popover"],
  ["Primary foreground on primary", "primary-foreground", "primary"],
  ["Secondary foreground on secondary", "secondary-foreground", "secondary"],
  ["Muted foreground on muted", "muted-foreground", "muted"],
  ["Accent foreground on accent", "accent-foreground", "accent"],
  ["Destructive foreground on destructive", "destructive-foreground", "destructive"],
  ["Sidebar foreground on sidebar", "sidebar-foreground", "sidebar"],
  ["Sidebar primary foreground on sidebar primary", "sidebar-primary-foreground", "sidebar-primary"],
  ["Sidebar accent foreground on sidebar accent", "sidebar-accent-foreground", "sidebar-accent"]
]);

const OPTIONAL_TEXT_PAIRS = Object.freeze([
  ["Success foreground on success", "success-foreground", "success"],
  ["Warning foreground on warning", "warning-foreground", "warning"],
  ["Info foreground on info", "info-foreground", "info"]
]);

const FOCUS_SURFACES = Object.freeze([
  ["Applied outline ring against background", "ring", "background"],
  ["Applied outline ring against card", "ring", "card"],
  ["Applied outline ring against popover", "ring", "popover"]
]);

const FOCUS_TOKEN_PAIRS = Object.freeze([
  ["Sidebar ring token against sidebar (opaque token reference)", "sidebar-ring", "sidebar"]
]);

const BOUNDARY_PAIRS = Object.freeze([
  ["Border against background", "border", "background"],
  ["Border against card", "border", "card"],
  ["Border against popover", "border", "popover"],
  ["Input boundary against background", "input", "background"],
  ["Input boundary against card", "input", "card"],
  ["Sidebar border against sidebar", "sidebar-border", "sidebar"]
]);

const TEXT_THRESHOLD = 4.5;
const NON_TEXT_THRESHOLD = 3;
const SRGB_GAMUT_EPSILON = 1e-7;
const OKLCH_GAMUT_SEARCH_STEPS = 32;

function splitFunctionalChannels(value) {
  const parts = value.trim().split("/");
  const channelText = parts[0].replace(/,/g, " ").trim();
  const channels = channelText.split(/\s+/).filter(Boolean);
  const alphaText = parts[1]?.trim();

  if (!alphaText && channels.length === 4) {
    return { channels: channels.slice(0, 3), alphaText: channels[3] };
  }

  return { channels, alphaText };
}

function parseAlpha(value) {
  if (value === undefined) return 1;
  const alpha = value.endsWith("%") ? Number.parseFloat(value) / 100 : Number.parseFloat(value);

  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
    throw new Error(`Invalid CSS color alpha: ${value}`);
  }

  return alpha;
}

function parseAngle(value) {
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) throw new Error(`Invalid CSS hue angle: ${value}`);
  if (value.endsWith("turn")) return amount * 360;
  if (value.endsWith("rad")) return (amount * 180) / Math.PI;
  if (value.endsWith("grad")) return amount * 0.9;
  return amount;
}

function oklchToLinearSrgb(lightness, chroma, hueRadians) {
  const a = chroma * Math.cos(hueRadians);
  const b = chroma * Math.sin(hueRadians);
  const lPrime = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mPrime = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const sPrime = lightness - 0.0894841775 * a - 1.291485548 * b;
  const l = lPrime ** 3;
  const m = mPrime ** 3;
  const s = sPrime ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}

function isInSrgbGamut(linearRgb) {
  return linearRgb.every(
    (channel) =>
      channel >= -SRGB_GAMUT_EPSILON &&
      channel <= 1 + SRGB_GAMUT_EPSILON
  );
}

function mapOklchToSrgb(lightness, chroma, hueRadians) {
  let linearRgb = oklchToLinearSrgb(lightness, chroma, hueRadians);
  let mappedChroma = chroma;
  let gamutMapped = false;

  if (!isInSrgbGamut(linearRgb)) {
    gamutMapped = true;
    let lower = 0;
    let upper = chroma;

    // Preserve OKLCH lightness and hue while reducing chroma to fit sRGB.
    // This is deterministic static sRGB mapping, not a browser screenshot.
    for (let step = 0; step < OKLCH_GAMUT_SEARCH_STEPS; step += 1) {
      const candidate = (lower + upper) / 2;
      const candidateRgb = oklchToLinearSrgb(lightness, candidate, hueRadians);

      if (isInSrgbGamut(candidateRgb)) {
        lower = candidate;
      } else {
        upper = candidate;
      }
    }

    mappedChroma = lower;
    linearRgb = oklchToLinearSrgb(lightness, mappedChroma, hueRadians);
  }

  const toSrgb = (channel) => {
    const clipped = Math.min(1, Math.max(0, channel));
    return clipped <= 0.0031308
      ? 12.92 * clipped
      : 1.055 * clipped ** (1 / 2.4) - 0.055;
  };

  return {
    color: {
      r: toSrgb(linearRgb[0]),
      g: toSrgb(linearRgb[1]),
      b: toSrgb(linearRgb[2]),
      a: 1,
      gamutMapped,
      sourceSpace: "oklch",
      mappedChroma
    },
    gamutMapped
  };
}

function parseOklch(value) {
  const match = value.match(
    /^oklch\(\s*([^\s]+)\s+([^\s]+)\s+([^\s/]+)(?:\s*\/\s*([^\s)]+))?\s*\)$/i
  );
  if (!match) return null;

  const lightness = match[1].endsWith("%")
    ? Number.parseFloat(match[1]) / 100
    : Number.parseFloat(match[1]);
  const chroma = match[2].endsWith("%")
    ? (Number.parseFloat(match[2]) / 100) * 0.4
    : Number.parseFloat(match[2]);
  const hue = (parseAngle(match[3]) * Math.PI) / 180;

  if (
    !Number.isFinite(lightness) ||
    !Number.isFinite(chroma) ||
    lightness < 0 ||
    lightness > 1 ||
    chroma < 0
  ) {
    throw new Error(`Invalid OKLCH color: ${value}`);
  }

  const mapped = mapOklchToSrgb(lightness, chroma, hue);

  return {
    ...mapped.color,
    a: parseAlpha(match[4])
  };
}

function parseHex(value) {
  const match = value.match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i);
  if (!match) return null;

  let digits = match[1];
  if (digits.length === 3 || digits.length === 4) {
    digits = [...digits].map((digit) => `${digit}${digit}`).join("");
  }

  const hasAlpha = digits.length === 8;
  return {
    r: Number.parseInt(digits.slice(0, 2), 16) / 255,
    g: Number.parseInt(digits.slice(2, 4), 16) / 255,
    b: Number.parseInt(digits.slice(4, 6), 16) / 255,
    a: hasAlpha ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1,
    gamutMapped: false
  };
}

function parseRgb(value) {
  const match = value.match(/^rgba?\((.*)\)$/i);
  if (!match) return null;

  const { channels, alphaText } = splitFunctionalChannels(match[1]);
  if (channels.length !== 3) throw new Error(`Invalid RGB color: ${value}`);

  const parseChannel = (channel) => {
    const parsed = channel.endsWith("%")
      ? Number.parseFloat(channel) / 100
      : Number.parseFloat(channel) / 255;

    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
      throw new Error(`Invalid RGB channel in: ${value}`);
    }
    return parsed;
  };

  return {
    r: parseChannel(channels[0]),
    g: parseChannel(channels[1]),
    b: parseChannel(channels[2]),
    a: parseAlpha(alphaText),
    gamutMapped: false
  };
}

function parseHsl(value) {
  const match = value.match(/^hsla?\((.*)\)$/i);
  if (!match) return null;

  const { channels, alphaText } = splitFunctionalChannels(match[1]);
  if (channels.length !== 3 || !channels[1].endsWith("%") || !channels[2].endsWith("%")) {
    throw new Error(`Invalid HSL color: ${value}`);
  }

  const hue = ((parseAngle(channels[0]) % 360) + 360) % 360;
  const saturation = Number.parseFloat(channels[1]) / 100;
  const lightness = Number.parseFloat(channels[2]) / 100;

  if (
    !Number.isFinite(saturation) ||
    !Number.isFinite(lightness) ||
    saturation < 0 ||
    saturation > 1 ||
    lightness < 0 ||
    lightness > 1
  ) {
    throw new Error(`Invalid HSL color: ${value}`);
  }

  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hueSection = hue / 60;
  const secondary = chroma * (1 - Math.abs((hueSection % 2) - 1));
  let rgbPrime;

  if (hueSection < 1) rgbPrime = [chroma, secondary, 0];
  else if (hueSection < 2) rgbPrime = [secondary, chroma, 0];
  else if (hueSection < 3) rgbPrime = [0, chroma, secondary];
  else if (hueSection < 4) rgbPrime = [0, secondary, chroma];
  else if (hueSection < 5) rgbPrime = [secondary, 0, chroma];
  else rgbPrime = [chroma, 0, secondary];

  const offset = lightness - chroma / 2;
  return {
    r: rgbPrime[0] + offset,
    g: rgbPrime[1] + offset,
    b: rgbPrime[2] + offset,
    a: parseAlpha(alphaText),
    gamutMapped: false
  };
}

export function parseCssColor(value) {
  const normalized = value.trim().toLowerCase();
  if (normalized === "white") return { r: 1, g: 1, b: 1, a: 1, gamutMapped: false };
  if (normalized === "black") return { r: 0, g: 0, b: 0, a: 1, gamutMapped: false };
  if (normalized === "transparent") return { r: 0, g: 0, b: 0, a: 0, gamutMapped: false };

  const color =
    parseOklch(normalized) ??
    parseHex(normalized) ??
    parseRgb(normalized) ??
    parseHsl(normalized);

  if (!color) {
    throw new Error(`Unsupported CSS color syntax: ${value}`);
  }

  return color;
}

function compositeOver(foreground, background) {
  if (background.a < 1) {
    throw new Error("Cannot calculate contrast against a translucent background without its rendered surface.");
  }
  if (foreground.a >= 1) return { ...foreground, a: 1 };

  const alpha = foreground.a;
  return {
    ...foreground,
    r: foreground.r * alpha + background.r * (1 - alpha),
    g: foreground.g * alpha + background.g * (1 - alpha),
    b: foreground.b * alpha + background.b * (1 - alpha),
    a: 1
  };
}

function applyOpacity(color, opacity) {
  return {
    ...color,
    a: color.a * opacity
  };
}

function linearize(channel) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color) {
  return (
    0.2126 * linearize(color.r) +
    0.7152 * linearize(color.g) +
    0.0722 * linearize(color.b)
  );
}

export function calculateContrastRatio(foreground, background) {
  const visibleForeground = compositeOver(foreground, background);
  const foregroundLuminance = relativeLuminance(visibleForeground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

function readThemeBlock(root, selector) {
  const block = root.nodes.find(
    (node) => node.type === "rule" && node.selector.trim() === selector
  );

  if (!block || block.type !== "rule") {
    throw new Error(`Theme CSS is missing the ${selector} block required for accessibility audit.`);
  }

  const properties = new Map();
  for (const node of block.nodes ?? []) {
    if (node.type !== "decl" || !node.prop.startsWith("--")) continue;
    if (properties.has(node.prop)) {
      throw new Error(`${selector} declares ${node.prop} more than once; run the theme CSS contract check first.`);
    }
    properties.set(node.prop, node.value.trim());
  }

  return properties;
}

function resolveTokenColor(tokenName, properties, visiting = new Set()) {
  const property = `--${tokenName}`;
  if (visiting.has(property)) {
    throw new Error(`Circular CSS variable reference detected at ${property}.`);
  }

  const value = properties.get(property);
  if (!value) throw new Error(`Missing ${property}.`);

  const reference = value.match(/^var\(\s*(--[a-z\d_-]+)\s*\)$/i);
  if (reference) {
    const next = new Set(visiting);
    next.add(property);
    return resolveTokenColor(reference[1].slice(2), properties, next);
  }

  return parseCssColor(value);
}

function parseTailwindOpacity(value) {
  if (value === undefined || value === "") return 1;

  const normalized = value.replace(/^\[|\]$/g, "");
  const parsed = normalized.endsWith("%")
    ? Number.parseFloat(normalized) / 100
    : Number.parseFloat(normalized);

  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1 && !normalized.endsWith("%")) {
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 && !normalized.includes(".")) {
      return parsed / 100;
    }
    throw new Error(`Unsupported Tailwind opacity modifier: ${value}`);
  }

  return parsed;
}

function readAppliedOutlineRingOpacity(root) {
  const baseLayer = root.nodes.find(
    (node) =>
      node.type === "atrule" &&
      node.name === "layer" &&
      node.params.trim() === "base"
  );

  if (!baseLayer || baseLayer.type !== "atrule") {
    return {
      opacity: null,
      source: null,
      detail: "No @layer base block was found."
    };
  }

  const universalRule = baseLayer.nodes?.find(
    (node) => node.type === "rule" && node.selector.trim() === "*"
  );

  if (!universalRule || universalRule.type !== "rule") {
    return {
      opacity: null,
      source: null,
      detail: "No universal (*) rule was found inside @layer base."
    };
  }

  const utilities = [];
  universalRule.walkAtRules("apply", (atRule) => {
    for (const utility of atRule.params.split(/\s+/).filter(Boolean)) {
      const match = utility.match(/^outline-ring(?:\/(.+))?$/);
      if (match) utilities.push({ utility, modifier: match[1] });
    }
  });

  if (utilities.length === 0) {
    return {
      opacity: null,
      source: null,
      detail: "No outline-ring utility was found in the @layer base universal rule."
    };
  }

  const distinct = new Set(utilities.map((entry) => entry.utility));
  if (distinct.size > 1) {
    return {
      opacity: null,
      source: utilities.map((entry) => entry.utility).join(", "),
      detail: "Conflicting outline-ring opacity utilities were found."
    };
  }

  const utility = utilities.at(-1);
  try {
    return {
      opacity: parseTailwindOpacity(utility.modifier),
      source: utility.utility,
      detail: null
    };
  } catch (error) {
    return {
      opacity: null,
      source: utility.utility,
      detail: error instanceof Error ? error.message : String(error)
    };
  }
}

function makeUnverifiedCheck(mode, pair, foregroundName, backgroundName, threshold, category, detail) {
  return {
    mode,
    pair,
    foreground: foregroundName,
    background: backgroundName,
    ratio: null,
    threshold,
    category,
    status: "UNVERIFIED",
    detail
  };
}

function makeCheck(
  mode,
  pair,
  foregroundName,
  backgroundName,
  properties,
  threshold,
  category,
  options = {}
) {
  try {
    const foreground = resolveTokenColor(foregroundName, properties);
    const background = resolveTokenColor(backgroundName, properties);
    const visibleForeground =
      options.foregroundOpacity === undefined
        ? foreground
        : applyOpacity(foreground, options.foregroundOpacity);
    const ratio = calculateContrastRatio(visibleForeground, background);
    const status = ratio < threshold
      ? category === "boundary" ? "REVIEW" : "FAIL"
      : "PASS";

    const notes = [];
    if (foreground.gamutMapped || background.gamutMapped) {
      notes.push("OKLCH chroma reduced to fit sRGB for static calculation");
    }
    if (options.foregroundOpacity !== undefined) {
      notes.push(
        `${Math.round(options.foregroundOpacity * 100)}% opacity from ${options.opacitySource}`
      );
    }
    if (options.note) notes.push(options.note);

    return {
      mode,
      pair,
      foreground: foregroundName,
      background: backgroundName,
      ratio,
      threshold,
      category,
      status,
      notes
    };
  } catch (error) {
    return {
      mode,
      pair,
      foreground: foregroundName,
      background: backgroundName,
      ratio: null,
      threshold,
      category,
      status: "UNVERIFIED",
      detail: error instanceof Error ? error.message : String(error)
    };
  }
}

function addPairs(target, mode, properties, pairs, threshold, category, optional = false) {
  for (const [label, foreground, background] of pairs) {
    if (
      optional &&
      (!properties.has(`--${foreground}`) || !properties.has(`--${background}`))
    ) {
      continue;
    }

    target.push(
      makeCheck(mode, label, foreground, background, properties, threshold, category)
    );
  }
}

export function auditThemeAccessibility(cssText) {
  const root = postcss.parse(cssText, { from: "theme.css" });
  const modes = [
    { name: "Light", properties: readThemeBlock(root, ":root") },
    { name: "Dark", properties: readThemeBlock(root, ".dark") }
  ];

  const textChecks = [];
  const focusChecks = [];
  const focusTokenChecks = [];
  const chartChecks = [];
  const boundaryChecks = [];
  const focusOpacity = readAppliedOutlineRingOpacity(root);

  for (const mode of modes) {
    addPairs(textChecks, mode.name, mode.properties, TEXT_PAIRS, TEXT_THRESHOLD, "text");
    addPairs(
      textChecks,
      mode.name,
      mode.properties,
      OPTIONAL_TEXT_PAIRS,
      TEXT_THRESHOLD,
      "text",
      true
    );

    for (const [label, foreground, background] of FOCUS_SURFACES) {
      if (focusOpacity.opacity === null) {
        focusChecks.push(
          makeUnverifiedCheck(
            mode.name,
            label,
            foreground,
            background,
            NON_TEXT_THRESHOLD,
            "focus-indicator",
            focusOpacity.detail
          )
        );
      } else {
        focusChecks.push(
          makeCheck(
            mode.name,
            label,
            foreground,
            background,
            mode.properties,
            NON_TEXT_THRESHOLD,
            "focus-indicator",
            {
              foregroundOpacity: focusOpacity.opacity,
              opacitySource: focusOpacity.source
            }
          )
        );
      }
    }

    addPairs(
      focusTokenChecks,
      mode.name,
      mode.properties,
      FOCUS_TOKEN_PAIRS,
      NON_TEXT_THRESHOLD,
      "focus-token-reference"
    );

    const chartPairs = [];
    for (let index = 1; index <= 5; index += 1) {
      const token = `chart-${index}`;
      if (!mode.properties.has(`--${token}`)) continue;
      chartPairs.push([`${token} against background`, token, "background"]);
      chartPairs.push([`${token} against card`, token, "card"]);
    }

    addPairs(
      chartChecks,
      mode.name,
      mode.properties,
      chartPairs,
      NON_TEXT_THRESHOLD,
      "graphical-object"
    );

    addPairs(
      boundaryChecks,
      mode.name,
      mode.properties,
      BOUNDARY_PAIRS,
      NON_TEXT_THRESHOLD,
      "boundary",
      true
    );
  }

  const requiredChecks = [...textChecks, ...focusChecks, ...chartChecks];
  const requiredFailures = requiredChecks.filter((check) => check.status !== "PASS");
  const confirmedFailures = requiredChecks.filter((check) => check.status === "FAIL");
  const unverifiedRequiredChecks = requiredChecks.filter((check) => check.status === "UNVERIFIED");
  const boundaryReviews = boundaryChecks.filter((check) => check.status !== "PASS");
  const gamutMappedChecks = [...textChecks, ...focusChecks, ...focusTokenChecks, ...chartChecks]
    .filter((check) => check.notes?.some((note) => note.includes("chroma reduced")));

  return {
    textChecks,
    focusChecks,
    focusTokenChecks,
    chartChecks,
    nonTextChecks: [...focusChecks, ...chartChecks],
    boundaryChecks,
    requiredChecks,
    requiredFailures,
    confirmedFailures,
    unverifiedRequiredChecks,
    boundaryReviews,
    gamutMappedChecks,
    focusOpacity,
    isAaReady: requiredFailures.length === 0
  };
}

function formatTable(checks) {
  if (!checks.length) return "No applicable token pairs were found.\n";

  const rows = [
    "| Mode | Pair | Ratio | Target | Status | Notes |",
    "|---|---|---:|---:|---|---|"
  ];

  for (const check of checks) {
    const ratio = check.ratio === null ? "—" : `${check.ratio.toFixed(2)}:1`;
    const notes = [
      ...(check.notes ?? []),
      ...(check.detail ? [check.detail] : [])
    ].join("; ");
    rows.push(
      `| ${check.mode} | ${check.pair} | ${ratio} | ${check.threshold.toFixed(1)}:1 | ${check.status} | ${notes || "—"} |`
    );
  }

  return `${rows.join("\n")}\n`;
}

export function formatAccessibilityReport(report) {
  const lines = [
    "# Matrix UI Theme Accessibility Audit",
    "",
    "Source: `matrix-ui/tokens/theme.css`",
    "",
    "## Text contrast — WCAG 2.2 SC 1.4.3 AA (4.5:1)",
    "",
    formatTable(report.textChecks),
    "## Rendered focus-indicator token contrast — WCAG 2.2 SC 1.4.11 AA (3:1)",
    "",
    `Applied outline utility: ${report.focusOpacity.source ?? "not detected"}`,
    `Applied outline opacity: ${report.focusOpacity.opacity === null ? "unverified" : `${Math.round(report.focusOpacity.opacity * 100)}%`}`,
    "",
    formatTable(report.focusChecks),
    "## Additional focus-token diagnostics",
    "",
    "These opaque token comparisons are reference checks only. They do not establish the opacity or geometry used by each component.",
    "",
    formatTable(report.focusTokenChecks),
    "## Chart graphical-object contrast — WCAG 2.2 SC 1.4.11 AA (3:1 reference)",
    "",
    formatTable(report.chartChecks),
    "## Component boundary diagnostics — contextual review (3:1 reference)",
    "",
    formatTable(report.boundaryChecks),
    "## Summary",
    "",
    `- Text pairs evaluated: ${report.textChecks.length}`,
    `- Focus indicator pairs evaluated: ${report.focusChecks.length}`,
    `- Focus-token reference pairs evaluated: ${report.focusTokenChecks.length}`,
    `- Chart graphical pairs evaluated: ${report.chartChecks.length}`,
    `- Confirmed contrast failures: ${report.confirmedFailures.length}`,
    `- Unverified required checks: ${report.unverifiedRequiredChecks.length}`,
    `- Required AA findings (FAIL or UNVERIFIED): ${report.requiredFailures.length}`,
    `- Context-dependent boundary reviews: ${report.boundaryReviews.length}`,
    `- Contrast checks using an OKLCH color statically mapped to sRGB: ${report.gamutMappedChecks.length}`,
    `- AA token result: **${report.isAaReady ? "PASS" : "NOT READY — candidate has findings"}**`,
    "",
    "OKLCH values outside sRGB are mapped for this static calculation by reducing chroma while preserving OKLCH lightness and hue. This deterministic approximation is not a browser screenshot or a guarantee of identical rendering across browser color-management implementations.",
    "",
    "Focus checks apply the opacity found in the universal @layer base @apply outline-ring utility and composite it over each listed surface. This still does not verify focus-indicator area, shape, offset, keyboard visibility or component-specific overrides. Those require browser and manual review.",
    "",
    "Boundary findings are diagnostics, not automatic failures: WCAG 1.4.11 requires 3:1 only when that visual boundary is necessary to identify a control or state. Review actual inputs, controls and adjacent surfaces.",
    "",
    "Chart checks compare each chart token with background and card surfaces. They do not verify series-to-series distinguishability, labels, patterns or non-color alternatives.",
    ""
  ];

  return lines.join("\n");
}

async function main() {
  const strict = process.argv.includes("--strict");
  const cssText = await readFile(themePath, "utf8");
  const report = auditThemeAccessibility(cssText);
  console.log(formatAccessibilityReport(report));

  if (strict && !report.isAaReady) {
    console.error(
      "Strict accessibility gate failed. Resolve all FAIL and UNVERIFIED required checks before release."
    );
    process.exitCode = 1;
  } else if (!strict && !report.isAaReady) {
    console.log("Report-only mode: findings do not fail this command. Use --strict for an acceptance gate.");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
