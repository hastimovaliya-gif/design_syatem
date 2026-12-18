export interface ParsedCssColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface ThemeContrastCheck {
  mode: "Light" | "Dark";
  pair: string;
  foreground: string;
  background: string;
  ratio: number | null;
  threshold: number;
  category: "text" | "focus-indicator" | "graphical-object" | "boundary";
  status: "PASS" | "FAIL" | "REVIEW" | "UNVERIFIED";
  detail?: string;
}

export interface ThemeAccessibilityReport {
  textChecks: ThemeContrastCheck[];
  nonTextChecks: ThemeContrastCheck[];
  boundaryChecks: ThemeContrastCheck[];
  requiredFailures: ThemeContrastCheck[];
  boundaryReviews: ThemeContrastCheck[];
  isAaReady: boolean;
}

export function parseCssColor(value: string): ParsedCssColor;
export function calculateContrastRatio(foreground: ParsedCssColor, background: ParsedCssColor): number;
export function auditThemeAccessibility(cssText: string): ThemeAccessibilityReport;
export function formatAccessibilityReport(report: ThemeAccessibilityReport): string;
