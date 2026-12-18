# Matrix UI Storybook

This workspace (`@matrix-ui/storybook`) is the development preview and documentation surface for Matrix UI. It is not a registry package and does not own canonical component source.

## Source ownership

Canonical installable source is maintained in `../matrix-ui/registry/`. Storybook imports that source through aliases configured in `.storybook/main.ts`:

| Alias | Canonical source directory |
|---|---|
| `@/components/ui` and `@/ui` | `matrix-ui/registry/ui` |
| `@/components` | `matrix-ui/registry/components` |
| `@/lib` | `matrix-ui/registry/lib` |
| `@/hooks` | `matrix-ui/registry/hooks` |

Do not copy canonical component implementations into Storybook. Stories should import the canonical source and remain focused on examples, controls, documentation and behavior verification.

## Current Storybook coverage

The current story tree contains three story files:

- `stories/ui/button/button.stories.tsx` — Button examples;
- `stories/ui/separator/separator.stories.tsx` — Separator examples;
- `stories/theme/semantic-theme-preview.stories.tsx` — semantic theme and contrast review surface.

This is not yet complete Storybook coverage for all 62 UI registry items. The registry validator requires stories for items whose lifecycle is `experimental` or `stable`; draft items may not yet have a story, but an existing story must import the canonical source through the configured alias.

## Preview configuration

`.storybook/main.ts` configures:

- `@storybook/react-vite`;
- `@storybook/addon-docs`;
- `@storybook/addon-a11y`;
- `@storybook/addon-vitest`;
- story discovery under `stories/**/*.mdx` and `stories/**/*.stories.@(ts|tsx)`.

`.storybook/preview-annotations.tsx` provides document-level global controls for:

- theme: `light` and `dark`;
- direction: `ltr` and `rtl`;
- locale: `en`, `ar` and `hi`.

The preview applies theme, `dir` and `lang` to `document.documentElement`, so portalled Base UI content inherits the same document settings. The semantic-theme preview is intentionally forced to Light mode for its side-by-side comparison.

The accessibility addon is currently configured with `a11y.test: "todo"`. Accessibility findings are useful review signals but are not configured as a blocking Storybook test gate.

## Styles

`src/styles/globals.css` loads:

```css
@import "tailwindcss";
@import "shadcn/tailwind.css";
@import "tw-animate-css";
@import "../../../matrix-ui/tokens/theme.css";
```

It also defines the Tailwind dark variant and source scans for Storybook stories, documentation and canonical registry source. The registry `theme` base item is currently `experimental`. See the [theme architecture and accessibility requirements](../docs/architecture/MATRIX_UI_PLATFORM_ENGINEERING_HANDBOOK.md#7-theme-architecture-and-current-status).

## Commands

Run from the repository root:

```powershell
# Start Storybook on port 6006
pnpm dev

# Run Storybook browser tests
pnpm check:storybook-vitest

# Build the static Storybook site
pnpm build:storybook
```

Workspace-specific commands:

```powershell
pnpm --filter @matrix-ui/storybook typecheck
pnpm --filter @matrix-ui/storybook lint
pnpm --filter @matrix-ui/storybook build-storybook
pnpm --filter @matrix-ui/storybook dev
```

`pnpm --filter @matrix-ui/storybook dev` starts the Vite app server; `pnpm dev` starts Storybook itself.

## Adding a component story

For a new registry UI item, the root command below creates a starter story alongside the canonical source and consumer component test:

```powershell
pnpm new ui <component-name>
```

Review and expand the story before considering the item for `experimental` or `stable`. A story must import the corresponding canonical source through `@/components/ui/<component-name>`. Do not use the story as the component source of truth.
