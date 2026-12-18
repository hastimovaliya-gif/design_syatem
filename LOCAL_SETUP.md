# Matrix UI Platform — Local Setup Guide

**Scope:** Windows PowerShell setup for the current `matrix-ui-platform` workspace. Commands run from the repository root unless a different working directory is stated.<br>
**Snapshot:** 10 December 2026.

## 1. Repository layout

```text
matrix-ui-platform/
├── matrix-ui/                         # Registry source and tooling
│   ├── registry/                      # Canonical shadcn registry source and manifests
│   ├── tokens/                        # Theme CSS input
│   ├── scripts/                       # Build, validation, inventory, add/remove and server tools
│   ├── tests/                         # Registry, theme, transform and component lifecycle tests
│   ├── registry.json
│   ├── components.json
│   ├── registry-validation.config.json
│   └── package.json
├── storybook/                         # @matrix-ui/storybook
│   ├── .storybook/
│   ├── stories/
│   ├── src/
│   └── package.json
├── tests/
│   └── consumer-fixture/              # @matrix-ui/consumer-fixture
│       ├── src/                        # CLI-installed source copies and fixture app
│       ├── tests/
│       │   ├── ui/                     # Tests for shadcn-aligned registry/ui items
│       │   ├── components/             # Tests for matrix-ui registry/components items
│       │   ├── integration/
│       │   ├── accessibility/
│       │   └── installed-stories/
│       ├── components.json
│       └── package.json
├── docs/
│   ├── architecture/adr/
│   ├── architecture/MATRIX_UI_PLATFORM_ENGINEERING_HANDBOOK.md
│   ├── consumers/MATRIX_UI_CONSUMER_INTEGRATION_STANDARD.md
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── eslint.config.mjs
├── .npmrc
├── .nvmrc
├── .editorconfig
└── .gitattributes
```

The workspace paths are exactly `matrix-ui`, `storybook` and `tests/consumer-fixture`. pnpm can select a workspace by its declared package name or directory path. Use `--filter ./matrix-ui` for package-local commands when selecting by path; the root shortcut commands already target the registry workspace. The supplied snapshot does not contain `.github/workflows/` or `docs/release/`; do not assume CI workflows or release documentation are already configured.

## 2. Prerequisites

| Tool | Required version / setting |
|---|---|
| Node.js | `26.13.1`; root engine range is `>=26.13.1 <27` |
| pnpm | `12.23.0` |
| Browser tests | Playwright Chromium |

With nvm-windows:

```powershell
nvm install 26.13.1
nvm use 26.13.1
node --version
npm install --global pnpm@12.23.0
pnpm --version
```

The root `.nvmrc` contains `26.13.1`. The root `.npmrc` contains:

```ini
save-exact=true
strict-peer-dependencies=true
engine-strict=true
```

Use the declared versions. The root package enforces the Node engine range and declares pnpm `12.23.0` as its package manager.

## 3. Clone and install

```powershell
git clone <repository-url> matrix-ui-platform
Set-Location .\matrix-ui-platform
node --version
pnpm --version
Get-Content .nvmrc
Get-Content .npmrc
pnpm install --frozen-lockfile
```

The workspace catalog is maintained in the root `pnpm-workspace.yaml`. Add dependencies through pnpm commands and keep the single root `pnpm-lock.yaml` synchronized; do not hand-edit the lockfile or add nested workspace files.

## 4. Install the Playwright browser

Storybook and consumer-fixture Vitest projects use the Playwright browser provider with headless Chromium:

```powershell
pnpm exec playwright install chromium
```

Rerun this command if browser tests report that the Chromium executable is missing.

## 5. Build and validate the registry

From the repository root:

```powershell
pnpm registry:build
```

The root command delegates to the registry workspace located in `matrix-ui/` and runs the following steps:

1. `theme:build` reads `matrix-ui/tokens/theme.css`, validates its shadcn/Tailwind v4 structure and generates the `theme` base item in `matrix-ui/registry/base/registry.json` from `registry/base/registry.template.json`.
2. `registry:validate` runs the official shadcn registry validator and the repository-specific registry validator.
3. The previous `matrix-ui/dist/r/` output is removed.
4. `shadcn build registry.json --output ./dist/r` generates the registry index and item JSON files.

Generated output is located at `matrix-ui/dist/r/`. Do not edit it manually. Edit canonical source, category manifests, the theme CSS input or theme template as appropriate, then rebuild.

To validate without rebuilding:

```powershell
pnpm --filter ./matrix-ui registry:validate
```

The theme contract test verifies the CSS structure and semantic wiring. It does not prove contrast or complete accessibility. See the theme audit section in the Engineering Handbook.

## 6. Start Storybook

```powershell
pnpm dev
```

Open `http://localhost:6006`. The root command starts Storybook using `storybook dev -p 6006`.

To start the Storybook workspace's Vite application instead of Storybook:

```powershell
pnpm --filter @matrix-ui/storybook dev
```

The Vite app server is a separate command and is not the normal component documentation surface.

Current Storybook stories include Button, Separator and the semantic theme preview. The Storybook preview toolbar exposes Light/Dark, LTR/RTL and locale settings. This is not yet complete story coverage for all 62 UI registry items.

## 7. Verify the consumer fixture

The consumer fixture is a private Vite + React + TypeScript workspace. Its `components.json` maps `@matrix-ui` to the local test server:

`http://127.0.0.1:4174/r/{name}.json`

Build the registry first:

```powershell
pnpm registry:build
```

In Terminal A, from the repository root, start the loopback-only registry server:

```powershell
node matrix-ui/scripts/serve-registry.mjs matrix-ui/dist 4174
```

The server binds to `127.0.0.1` and serves the supplied directory. It supports GET and HEAD requests. It is for local fixture validation only; do not use it as a production registry host.

In Terminal B, install or refresh the neutral theme first, then selected UI items from the fixture directory:

```powershell
Set-Location .\tests\consumer-fixture
pnpm exec shadcn add @matrix-ui/theme --overwrite
pnpm exec shadcn add @matrix-ui/button
```

The theme install updates the fixture `src/index.css` through the CLI. Treat that file as the consumer-installed copy, not a second source of design values. Do not edit it by hand to repair theme differences; rebuild the registry and re-run the CLI installation instead.

Replace `button` with another item name. The shadcn CLI reads the fixture's `components.json` from the current working directory.

Return to the repository root:

```powershell
Set-Location ..\..
pnpm --filter @matrix-ui/consumer-fixture typecheck
pnpm test:installed
pnpm --filter @matrix-ui/consumer-fixture build
```

Stop the server in Terminal A with `Ctrl+C`.

The fixture snapshot already contains installed copies for the 62 UI registry items. Use the following helper to verify the complete installed-source inventory against canonical source:

```powershell
pnpm fixture:verify
```

This verifies the expected installed UI files and the fixture transformation rules. It does not install components and does not replace browser tests.

## 8. Run the repository quality checks

```powershell
pnpm check
pnpm build:storybook
```

`pnpm check` runs:

1. registry workspace lint, TypeScript check, Vitest tests and registry validation.
2. Storybook TypeScript check.
3. Storybook Vitest browser project.
4. Consumer fixture browser tests.

`pnpm check` does **not** run Storybook lint/build, consumer fixture typecheck/build, registry build, source-parity verification, the strict theme contrast audit, license audit or the registry-add E2E workflow. Run the relevant additional commands explicitly when validating those areas.

## 9. matrix-ui custom component lifecycle

The `registry/ui/` category is reserved for shadcn-aligned upstream UI components. New independently authored matrix-ui components belong in `registry/components/` and are managed with the root add/remove scripts.

### Add

```powershell
pnpm run add component camera-preview-tile
```

The command creates:

- `matrix-ui/registry/components/<name>.tsx`;
- `storybook/stories/components/<name>/<name>.stories.tsx`;
- `tests/consumer-fixture/tests/components/<name>.test.tsx`;
- a sorted entry in `matrix-ui/registry/components/registry.json`.

Names must be lowercase kebab-case, begin with a letter and use single hyphens between alphanumeric segments. Windows reserved names, globally duplicated registry item names and existing target paths are rejected. The new item starts with lifecycle `draft`. The add command does not install the item into the consumer fixture.

### Remove

Always inspect the removal plan before deleting files:

```powershell
pnpm run remove component camera-preview-tile --dry-run
```

Run interactive removal after reviewing the plan:

```powershell
pnpm run remove component camera-preview-tile
```

For a non-interactive removal, pass `--yes` only after reviewing the dry-run:

```powershell
pnpm run remove component camera-preview-tile --yes
```

Removal deletes the component's declared canonical source files, its generated Storybook story folder, its consumer fixture test and its `registry/components/registry.json` entry. It refuses unsafe paths, unexpected files in the component's Storybook folder and items registered in another category.

Removal does not modify `registry/ui/`, shared dependencies, installed consumer copies or generated `matrix-ui/dist/r/` output. Rebuild after removal:

```powershell
pnpm registry:build
```

Use `pnpm run add` and `pnpm run remove`; do not use bare `pnpm add` or `pnpm remove`, because those are pnpm's package-management commands.

## 10. Registry add end-to-end workflow

```powershell
pnpm test:scaffold:e2e
```

This is a write-producing maintainer workflow. It creates a disposable component probe using `pnpm run add component`, validates and builds the registry, serves it locally, installs the probe through the shadcn CLI, verifies consumer source parity, runs Storybook and consumer checks, restores protected fixture files and the original components manifest, removes probe artifacts and rebuilds clean registry output.

Run it when no other process is changing the fixture or using the configured port. The runner refuses to overwrite pre-existing probe paths and does not terminate an unknown server. If cleanup fails or the process is interrupted, inspect the worktree and generated output before rerunning.

## 11. First-run troubleshooting

**Toolchain mismatch**

```powershell
node --version
pnpm --version
```

Use Node `26.13.1` and pnpm `12.23.0`, then reinstall with `pnpm install --frozen-lockfile`.

**Missing Chromium**

```powershell
pnpm exec playwright install chromium
```

**Port 4174 already in use** — identify the process and stop only a process you own. The registry add E2E runner does not terminate an unknown process.

**Stale or missing registry artifacts**

```powershell
pnpm registry:build
Get-ChildItem .\matrix-ui\dist\r
```

**Port 6006 unavailable** — stop the Storybook process you own or use an approved alternative port configuration.

**CLI cannot resolve `@matrix-ui`** — confirm you are running `pnpm exec shadcn add ...` from `tests/consumer-fixture` and that the local server is running with the configured `components.json` URL.

## 12. Important boundaries

- Actual consumer products live in separate repositories; the fixture is the only consumer application in this repository.
- `matrix-ui/registry/` is canonical installable source; `matrix-ui/dist/r/` is generated output.
- Storybook stories import canonical registry source; consumer fixture tests exercise installed copies.
- `pnpm fixture:verify` checks registry-to-fixture UI source parity.
- `pnpm run add component <name>` creates an matrix-ui authored custom component; `pnpm run remove component <name>` removes its generated files and manifest entry. Neither command installs or removes consumer copies.
- `registry/ui/` remains reserved for shadcn-aligned upstream components.
- `pnpm test:scaffold:e2e` is a write-producing maintainer workflow; it is not part of the regular `pnpm check` command.
- The registry homepage is a placeholder and there is no stable production registry release. Do not configure product applications to use the placeholder or local loopback server.
