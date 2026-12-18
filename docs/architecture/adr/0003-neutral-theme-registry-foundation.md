# ADR 0003: Neutral Theme Foundation

- **Status:** Accepted; the registry theme item remains `experimental`
- **Decision date:** 10 December 2026
- **Decision owners:** platform owner and design-system owner

## Context

Matrix UI distributes source through the shadcn registry protocol. Consuming applications need a consistent Tailwind CSS v4 foundation for semantic colors, component surfaces, focus indicators, charts, sidebars and radius tokens.

The theme must have one canonical source in the platform repository. The registry build packages that source as a base item, Storybook uses it for platform previews, and the private consumer fixture validates the stylesheet installed through the shadcn CLI.

The theme is a neutral platform foundation. Its current experimental lifecycle does not represent approval of a branded production palette or a published stable release.

## Decision

1. `matrix-ui/tokens/theme.css` is the canonical Tailwind CSS v4 theme source.
2. `matrix-ui/registry/base/registry.template.json` defines the `theme` base item. Its `meta.matrix.theme` value is `default`, and its lifecycle is `experimental`.
3. UI registry items that require the base theme declare `@matrix-ui/theme` as a registry dependency.
4. `matrix-ui/registry/base/registry.json` and `matrix-ui/dist/r/` are generated outputs. Regenerate them through the registry build; never edit generated JSON by hand.
5. Storybook imports the canonical theme source through its global stylesheet. The private consumer fixture receives the theme through the shadcn CLI.
6. The fixture's `tests/consumer-fixture/src/index.css` is the CLI-managed installed stylesheet. It is not a second hand-maintained theme source.
7. Browser verification compares the fixture's installed Light and Dark semantic declarations with the canonical theme source. Tests must exercise the installed stylesheet rather than bypassing it by importing only the canonical source.
8. The current semantic scope includes success and warning foreground/surface pairs. It does not define an `info` pair. Consumers must use only roles present in the installed theme item.

## Accessibility and release requirements

The 10 December 2026 report-only audit evaluated 26 text pairs, 6 focus-indicator pairs, 2 additional focus-token reference pairs and 20 chart graphical pairs. It reported zero required contrast failures and zero unverified required checks. Twelve border/input combinations remain contextual review items.

The contextual boundary diagnostics are not automatic failures. Review whether each boundary is necessary to identify a control or state and inspect the rendered component. Do not change token values solely to force every contextual diagnostic to 3:1.

The strict theme audit, installed-consumer browser suite, axe checks and rendered/manual keyboard review are required parts of release assessment. Token calculations alone do not prove complete WCAG conformance.

The theme item remains `experimental` until the design-system owner approves the intended product style and all applicable release gates are satisfied. This decision does not authorize a stable production release or publication to a production registry endpoint.

## Consequences

- The platform has one canonical theme source and one registry base item.
- Storybook previews the same canonical theme source that the registry distributes.
- The private fixture validates the real CLI installation path and the installed stylesheet.
- Consumers use declared semantic roles and keep application-specific branding, font assets and product styles under their own design-system governance.
- Changes to semantic token names, theme mappings, lifecycle or installation behavior require a reviewed update to this decision and the corresponding tests.
