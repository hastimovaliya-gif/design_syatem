# Matrix UI Consumer Fixture

The `@matrix-ui/consumer-fixture` workspace is a private Vite + React + TypeScript application used to validate Matrix UI as an external shadcn-registry consumer. It is a test fixture, not a product application, reusable package or public starter template.

## Why this workspace exists

The fixture exercises the consumer side of the registry contract:

1. it has its own `components.json`, aliases, stylesheet and dependency manifest;
2. registry items are installed into the fixture by the shadcn CLI;
3. tests import the installed source copies from the fixture's own paths;
4. browser tests, typechecking and a production Vite build validate the consumer result.

Do not point fixture aliases at `matrix-ui/registry/`. The fixture must continue testing its installed copies rather than importing the canonical source directly.

## Current configuration

| Setting | Current value |
|---|---|
| Workspace path | `tests/consumer-fixture` |
| Package name | `@matrix-ui/consumer-fixture` |
| App | Vite + React + TypeScript |
| CSS | Tailwind CSS v4, shadcn Tailwind CSS and `tw-animate-css` |
| Browser tests | Vitest + `@vitest/browser-playwright` + headless Chromium |
| Viewport | `1280 × 800` |
| Registry namespace | `@matrix-ui` |
| Local registry mapping | `http://127.0.0.1:4174/r/{name}.json` |
| UI target alias | `@/components/ui` |
| RTL | `components.json` currently sets `rtl: false` |

The fixture's `components.json` points its Tailwind CSS path to `src/index.css` and defines its own consumer aliases. Preserve this consumer configuration independently from the registry package's `components.json`.

## Current installed inventory and tests

The source tree contains installed UI copies for all 62 currently registered UI items under `src/components/ui/`.

| Test group | Current files | Purpose |
|---|---:|---|
| `tests/components/` | 62 | Component-level browser tests for the registered UI items |
| `tests/accessibility/` | 3 | Accessibility checks for dialog semantics, form controls and keyboard/status behavior |
| `tests/integration/` | 3 | Cross-component integration scenarios |
| `tests/installed-stories/` | 3 | Installed-source story checks for Button, Separator and theme |

The counts reflect test files in the current repository snapshot. They do not prove every component variant, state or assistive-technology scenario is fully covered.

## Commands

Run from the repository root:

```powershell
# Run the entire consumer fixture browser suite
pnpm test:installed

# Type-check the fixture
pnpm --filter @matrix-ui/consumer-fixture typecheck

# Build the fixture
pnpm --filter @matrix-ui/consumer-fixture build

# Verify installed UI source parity against canonical registry source
pnpm fixture:verify
```

Run an individual test from the repository root:

```powershell
pnpm --filter @matrix-ui/consumer-fixture exec vitest run --config vitest.config.ts tests/components/button.test.tsx
pnpm --filter @matrix-ui/consumer-fixture exec vitest run --config vitest.config.ts tests/installed-stories/separator.test.tsx
```

## Install or refresh an item from the local registry

First build the registry and start the local fixture server in Terminal A:

```powershell
pnpm registry:build
node matrix-ui/scripts/serve-registry.mjs matrix-ui/dist 4174
```

The server binds to `127.0.0.1`. Keep it running while the CLI fetches an item.

In Terminal B:

```powershell
Set-Location .\tests\consumer-fixture
pnpm exec shadcn add @matrix-ui/button
```

Use the desired item name instead of `button`. Return to the repository root and run typecheck, tests and build. Stop the server with `Ctrl+C` when finished.

The fixture already contains the current 62 UI item copies. Reinstall only when deliberately validating an updated item or testing the CLI installation path. Review changes to `src/`, `package.json` and the lockfile after installation.

## Source parity helper

`pnpm fixture:verify` runs project-specific registry validation with inventory enabled and compares each registered UI file against the corresponding fixture copy using the configured alias transformation. The transform accounts for the registry and consumer `components.json` alias differences and the observed client directive behavior. The helper is read-only and does not install missing components.

## Test configuration

`vitest.config.ts` merges the fixture Vite configuration and configures:

- test inclusion for `tests/**/*.test.ts` and `tests/**/*.test.tsx`;
- `tests/installed-stories/setup.ts` as a setup file;
- Playwright browser provider;
- headless Chromium;
- a `1280 × 800` viewport;
- filesystem access for the fixture and Storybook directories.

## Boundaries

- Keep fixture dependencies and aliases representative of a real consumer; do not add canonical-source shortcuts.
- Consumer tests must exercise the installed source copies.
- Product-specific workflows, authentication, routing and APIs do not belong here.
- The local registry endpoint is test-only. No production registry endpoint is currently available.
- The root `pnpm check` runs the fixture browser suite but does not run the fixture's separate typecheck or production build; run those explicitly when needed.
