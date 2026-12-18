# Matrix UI Platform

**Product:** Matrix UI Platform<br>
**Registry identity:** `matrix-ui`<br>
**Consumer namespace:** `@matrix-ui`<br>
**Repository:** `matrix-ui-platform`

`matrix-ui-platform` is the source and engineering platform for Matrix UI. It owns the canonical installable component source, shadcn-compatible registry manifests, theme CSS packaging, validation and scaffolding tools, Storybook documentation, and a private consumer fixture used to verify registry installation.

Matrix UI uses the shadcn registry distribution model. A consuming application installs selected source files into its own repository through the shadcn CLI, installs the exact dependencies declared by the registry item, and owns the installed copies. Matrix UI remains the canonical source and governance point. This repository is not a published runtime component package.

> **Current repository status — 10 December 2026:** The pnpm workspace contains the registry package, Storybook and the private consumer fixture. The registry contains 67 items: the neutral `theme` base item, 62 UI items, 2 hooks and 2 libraries. All 62 UI items and both hooks are `draft`; `theme` is `experimental`; `utils` is the only `stable` item; `highlighter` is `draft`. There is no approved stable production registry release or operational public registry host. The registry homepage value is still a placeholder. The current build includes every item in the included category manifests; lifecycle metadata does not filter items from the shadcn build.

## Repository identity

| Name | Meaning |
|---|---|
| `matrix-ui-platform` | Engineering repository |
| Matrix UI Platform | Product and engineering platform |
| `matrix-ui` | shadcn registry identity in the root registry manifest |
| `@matrix-ui` | Registry namespace configured by consumers |
| `matrix-ui/` | Private registry workspace directory |
| `@matrix-ui/storybook` | Storybook workspace package |
| `@matrix-ui/consumer-fixture` | Private consumer validation workspace package |

## Architecture

```text
matrix-ui-platform/
├── matrix-ui/                         # Registry source, tooling and tests
│   ├── registry/                      # Canonical installable source and category manifests
│   │   ├── base/
│   │   ├── blocks/
│   │   ├── components/
│   │   ├── fonts/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── ui/
│   ├── tokens/                        # Canonical web theme CSS input
│   ├── scripts/                       # Build, validation, inventory, scaffolding and fixture tools
│   ├── tests/                         # Registry, theme, inventory and scaffolder tests
│   ├── registry.json                  # Root shadcn registry manifest
│   ├── components.json                # Registry-authoring shadcn configuration
│   ├── registry-validation.config.json
│   └── package.json
├── storybook/                         # @matrix-ui/storybook
│   ├── .storybook/                    # Storybook and preview configuration
│   ├── stories/                        # Stories importing canonical registry source
│   ├── src/                            # Storybook app and global styles
│   └── package.json
├── tests/
│   └── consumer-fixture/              # @matrix-ui/consumer-fixture
│       ├── src/                        # CLI-installed consumer copies and fixture app
│       ├── tests/                      # Component, accessibility, integration and story tests
│       ├── components.json             # Local @matrix-ui registry mapping
│       └── package.json
├── docs/
│   ├── architecture/
│   │   ├── adr/
│   │   └── MATRIX_UI_PLATFORM_ENGINEERING_HANDBOOK.md
│   ├── consumers/
│   └── design/
├── COMMANDS.md
├── LOCAL_SETUP.md
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── eslint.config.mjs
├── .npmrc
├── .nvmrc
├── .editorconfig
└── .gitattributes
```

The pnpm workspace has three members: `matrix-ui`, `storybook` and `tests/consumer-fixture`. The registry workspace lives in the `matrix-ui/` directory. pnpm can select it by its declared package name or by its directory path; the root `pnpm check` and `pnpm registry:build` shortcuts already target it, while individual commands in the documentation use path filtering (`--filter ./matrix-ui`). The fixture is a private automated consumer, not a deployable product app or public starter template. Storybook imports canonical source through aliases; the fixture validates the files installed into its own source tree.

`matrix-ui/registry/` is the canonical source. `matrix-ui/registry.json` includes nine category manifests. `matrix-ui/dist/r/` is generated registry output and must never be edited by hand. The build process cleans and recreates that output.

## Technology baseline

The root `pnpm-workspace.yaml`, workspace manifests and lockfile define the dependency graph. The currently declared baseline includes:

| Technology | Version | Responsibility |
|---|---:|---|
| Node.js | `26.13.1` | Runtime (`.nvmrc`; root engine range is `>=26.13.1 <27`) |
| pnpm | `12.23.0` | Workspace/package manager |
| React / React DOM | `19.3.1` | Component runtime |
| TypeScript | `5.9.3` | Strict type checking |
| Vite | `8.4.0` | Development and build tooling |
| Tailwind CSS / Vite plugin | `4.3.5` | CSS-first styling |
| shadcn CLI | `4.23.1` | Registry validation, build and consumer installation |
| Base UI | `@base-ui/react@1.9.0` | Accessible primitives used by applicable components |
| Storybook | `10.6.9` | Component stories and documentation |
| Vitest | `5.1.2` | Unit and browser test runner |
| Playwright | `1.65.1` | Chromium browser provider |
| axe-core | `4.14.1` | Automated accessibility checks in the fixture |

Use `pnpm-lock.yaml` for resolved transitive versions. Registry item dependency strings must use exact package versions and must match the root pnpm catalog.

## Registry inventory and lifecycle

| Category | Registered items | Current lifecycle |
|---|---:|---|
| Base | 1 (`theme`) | `experimental` |
| UI | 62 | All `draft` |
| Hooks | 2 | Both `draft` |
| Libraries | 2 (`utils`, `highlighter`) | `utils`: `stable`; `highlighter`: `draft` |
| Fonts, blocks, components, styles, pages | 0 | Empty category manifests |
| **Total** | **67** | — |

The 62 UI items are: `accordion`, `alert-dialog`, `alert`, `aspect-ratio`, `attachment`, `avatar`, `badge`, `breadcrumb`, `bubble`, `button-group`, `button`, `calendar`, `card`, `carousel`, `chart`, `checkbox`, `code-block`, `collapsible`, `combobox`, `context-menu`, `dialog`, `direction`, `drawer`, `dropdown-menu`, `empty`, `field`, `hover-card`, `input-group`, `input-otp`, `input`, `item`, `kbd`, `label`, `marker`, `menubar`, `message-scroller`, `message`, `native-select`, `navigation-menu`, `pagination`, `popover`, `progress`, `questionnaire`, `radio-group`, `resizable`, `scroll-area`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `slider`, `spinner`, `switch`, `table`, `tabs`, `textarea`, `toast`, `toggle-group`, `toggle`, `tooltip`, and `trace`.

Lifecycle metadata is repository governance metadata. The official shadcn registry build does not use it as a release allowlist. Because the current root manifest includes all nine category manifests, a registry build emits draft and experimental items as well. Do not publish the current output as a production registry without a separate approved release filter and release process.

## Core engineering rules

- **One canonical source:** installable source lives under `matrix-ui/registry/`.
- **Official protocol first:** preserve the shadcn registry schema and CLI behavior; The repository validator adds project-specific rules.
- **Source ownership:** consumers own installed copies; this repository owns canonical source and release governance.
- **Exact dependencies:** registry item dependencies use exact `package@version` declarations that match the root pnpm catalog.
- **Explicit registry dependencies:** internal `@matrix-ui/<name>` dependencies must resolve to an included item.
- **Alias consistency:** `matrix-ui/tsconfig.json` defines canonical registry aliases; Storybook Vite aliases resolve to those same source directories.
- **Theme source:** `matrix-ui/tokens/theme.css` is the canonical neutral shadcn/Tailwind v4 CSS input for the `@matrix-ui/theme` base item. It is an experimental foundation, not a design-approved branded production theme.
- **No generated edits:** do not edit `matrix-ui/registry/base/registry.json` or `matrix-ui/dist/r/*.json` by hand; regenerate them from their source/template.
- **Neutral components:** registry source must not contain a consumer application's routing, authentication, APIs or business rules.
- **Upstream governance:** upstream mirroring is not implemented. Future synchronization must use explicit allowlisting and immutable provenance.

## Quality and test coverage present in the snapshot

| Area | Current files/checks |
|---|---|
| Registry engineering tests | 7 test files covering registry validation, inventory, consumer transform, scaffolding and theme contracts/audit |
| Consumer UI tests | 62 component test files, one for each registered UI item |
| Consumer accessibility tests | 4 browser test files |
| Consumer integration tests | 3 browser test files |
| Consumer installed-story tests | 1 browser test file: theme preview |
| Storybook stories | 3 story files: Button, Separator and semantic-theme preview |
| Consumer source parity | `pnpm fixture:verify` checks installed UI files against canonical source using the fixture transformation rules |
| Scaffold lifecycle E2E | `pnpm test:scaffold:e2e` exercises a disposable generated item through CLI installation and cleanup |

Coverage counts describe files present in the repository snapshot, not proof of complete behavior or accessibility conformance for every state of every component.

## Current readiness boundaries

- There is no production registry host. `https://registry.matrix-ui.example.com` in `matrix-ui/registry.json` is a placeholder.
- There is no published immutable stable registry release.
- There is no `.github/workflows/` directory in the supplied repository snapshot; CI workflows and branch protections are not configured here.
- The current registry build does not filter draft/experimental items.
- The 10 December theme audit reports 0 required contrast failures and 0 unverified required checks across 26 text, 6 focus-indicator, 2 focus-token reference and 20 chart-pair evaluations. Twelve border/input combinations remain contextual reviews, not automatic failures. The base theme remains `experimental` pending design and release approval.
- Storybook currently contains stories for Button, Separator and the semantic theme preview, not the complete component inventory.
- Storybook accessibility addon is configured with `test: "todo"`; it is not a blocking accessibility gate.
- The root `pnpm check` is a useful local quality command, but it does not run every lint, build, parity, release or strict accessibility check.

See the [Platform Engineering Handbook](./docs/architecture/MATRIX_UI_PLATFORM_ENGINEERING_HANDBOOK.md) for ownership, architecture, theme contracts and contributor rules; the [Consumer Integration Standard](./docs/consumers/MATRIX_UI_CONSUMER_INTEGRATION_STANDARD.md) for consumer installation and upgrade policy; and the [Storybook guide](./storybook/README.md) for stories and preview behavior.

## Getting started

Use Node.js `26.13.1` and pnpm `12.23.0`:

```powershell
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check
```

Start Storybook:

```powershell
pnpm dev
```

Open `http://localhost:6006`.

For full setup, registry installation and command details, see:

- [Local Setup Guide](./LOCAL_SETUP.md)
- [Command Reference](./COMMANDS.md)

## Common development commands

```powershell
# Complete root quality sequence
pnpm check

# Build the local registry output
pnpm registry:build

# Verify all installed UI copies against canonical registry source
pnpm fixture:verify

# Run the fixture browser suite
pnpm test:installed

# Build the Storybook site
pnpm build:storybook

# Scaffold a new UI registry item
pnpm new ui alert

# Run the disposable scaffold-to-consumer E2E workflow
pnpm test:scaffold:e2e
```

The scaffold command only creates a starting point. New items remain `draft` and require API, behavior, accessibility, Storybook and consumer review before lifecycle promotion.
