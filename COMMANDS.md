# Matrix UI Platform — Command Reference

**Toolchain:** Node `26.13.1`, pnpm `12.23.0`<br>
**Working directory:** repository root unless a command explicitly changes directory.<br>
**Snapshot:** 10 December 2026.

## 1. Toolchain and installation

| Purpose | Command |
|---|---|
| Check Node | `node --version` |
| Check pnpm | `pnpm --version` |
| Install from the root lockfile | `pnpm install --frozen-lockfile` |
| Install Playwright Chromium | `pnpm exec playwright install chromium` |
| List workspace packages | `pnpm -r list --depth -1` |

The root manifest declares Node `>=26.13.1 <27` and `packageManager: pnpm@12.23.0`. `.nvmrc` pins Node `26.13.1`.

Workspace selection note: the registry workspace directory is `matrix-ui/`. pnpm can select a workspace by its declared package name or by its directory path. Package-local examples in this guide use the path selector `--filter ./matrix-ui`. The root `pnpm check` and `pnpm registry:build` shortcuts are defined in the root `package.json` and already target the registry workspace.

## 2. Root scripts

| Command | Behavior |
|---|---|
| `pnpm dev` | Starts Storybook on port `6006` |
| `pnpm check` | Registry workspace check (lint, typecheck, tests and registry validation) → Storybook typecheck → Storybook Vitest browser project → consumer fixture browser tests |
| `pnpm registry:build` | Runs the registry theme build, official/custom validation, clean and shadcn registry build |
| `pnpm test:storybook` | Runs the Storybook package's `test-storybook` script |
| `pnpm check:storybook-vitest` | Runs the Storybook Vitest project once |
| `pnpm test:installed` | Runs the consumer fixture Vitest browser suite |
| `pnpm build:storybook` | Builds the static Storybook site |
| `pnpm run add component <name>` | Creates an matrix-ui authored component, Storybook story, consumer test and `registry/components/registry.json` entry |
| `pnpm run remove component <name>` | Interactively removes an matrix-ui custom component, its generated source/story/test files and its component manifest entry |
| `pnpm run remove component <name> --dry-run` | Shows the removal plan without changing files |
| `pnpm run remove component <name> --yes` | Confirms removal non-interactively; use only after reviewing the dry-run |
| `pnpm test:scaffold:e2e` | Runs a disposable add → registry build → CLI install → validation → cleanup workflow |
| `pnpm fixture:verify` | Verifies installed UI source files against canonical registry source |
| `pnpm license:audit` | Runs the declared license allow-list command; not yet an approved release gate |

The root `pnpm check` does not run Storybook lint/build, consumer fixture typecheck/build, registry build, `fixture:verify`, strict theme accessibility audit, license audit or the registry-add E2E workflow. Run those separately when they are relevant.

### License audit note

The root script invokes the `license-checker` executable, while the root development dependency is named `@lizenz/checker`. The executable/package relationship is not verified by the checked-in manifests alone. Treat `pnpm license:audit` as an unverified helper, not as a complete or blocking license-compliance gate, until its executable and policy behavior are confirmed in a clean install.

## 3. Registry workspace scripts

Workspace directory: `matrix-ui/`. Use `--filter ./matrix-ui` to select it by path.

| Command | Behavior |
|---|---|
| `pnpm --filter ./matrix-ui theme:build` | Reads `tokens/theme.css`, validates its CSS contract and generates the `theme` base item in `registry/base/registry.json` from `registry/base/registry.template.json` |
| `pnpm --filter ./matrix-ui theme:accessibility` | Runs the report-only WCAG theme token audit; contextual boundary diagnostics remain review items |
| `pnpm --filter ./matrix-ui theme:accessibility:strict` | Fails when any required contrast pair fails or cannot be evaluated |
| `pnpm --filter ./matrix-ui check:release` | Runs registry checks, rebuilds registry distribution, then runs strict theme accessibility gate |
| `pnpm --filter ./matrix-ui registry:validate` | Runs `shadcn registry validate` followed by the project-specific registry validator |
| `pnpm --filter ./matrix-ui registry:build` | Theme build → official/custom validation → clean `dist/r` → `shadcn build registry.json --output ./dist/r` |
| `pnpm --filter ./matrix-ui lint` | ESLint on `registry`, `scripts`, `tests` and `vitest.config.ts`, with zero warnings allowed |
| `pnpm --filter ./matrix-ui typecheck` | `tsc --noEmit` |
| `pnpm --filter ./matrix-ui test` | `vitest run --config vitest.config.ts` |
| `pnpm --filter ./matrix-ui check` | Lint → typecheck → tests → registry validation |

Generated registry output is `matrix-ui/dist/r/`. The registry build removes and recreates that directory.

### Run one registry test file

Paths are relative to `matrix-ui`:

```powershell
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/registry-validator/registry-validator.test.ts
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/registry-inventory/registry-inventory.test.ts
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/scaffolder/registry-item-lifecycle.test.ts
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/theme/theme-css-contract.test.ts
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/theme/theme-accessibility-audit.test.ts
```

### Run the theme contrast audit

Report mode prints results without failing the process for contrast findings:

```powershell
pnpm --filter ./matrix-ui theme:accessibility
```

Strict mode exits non-zero when a required pair fails or cannot be evaluated:

```powershell
pnpm --filter ./matrix-ui theme:accessibility:strict
```

The audit checks selected token pairs. It does not replace rendered component, keyboard, assistive-technology or manual accessibility review.

## 4. Storybook package scripts

Workspace package: `@matrix-ui/storybook`.

| Command | Behavior |
|---|---|
| `pnpm --filter @matrix-ui/storybook dev` | Starts the Vite app server |
| `pnpm --filter @matrix-ui/storybook build` | `tsc -b && vite build` for the Vite app |
| `pnpm --filter @matrix-ui/storybook typecheck` | `tsc -b --pretty false` |
| `pnpm --filter @matrix-ui/storybook lint` | `eslint . --max-warnings=0` |
| `pnpm --filter @matrix-ui/storybook preview` | Runs `vite preview` |
| `pnpm --filter @matrix-ui/storybook storybook` | Starts Storybook on port `6006` |
| `pnpm --filter @matrix-ui/storybook build-storybook` | Builds the static Storybook site |
| `pnpm --filter @matrix-ui/storybook test-storybook` | Runs `vitest --project=storybook` |

Root shortcuts: `pnpm dev`, `pnpm test:storybook`, `pnpm check:storybook-vitest` and `pnpm build:storybook`.

Story discovery is configured for `../stories/**/*.mdx` and `../stories/**/*.stories.@(ts|tsx)`. The current source tree contains three story files: Button, Separator and the semantic theme preview.

Run the Storybook Vitest project or filter by test name:

```powershell
pnpm --filter @matrix-ui/storybook exec vitest run --project=storybook
pnpm --filter @matrix-ui/storybook exec vitest run --project=storybook -t "story test name"
```

## 5. Consumer fixture package scripts

Workspace package: `@matrix-ui/consumer-fixture`.

| Command | Behavior |
|---|---|
| `pnpm --filter @matrix-ui/consumer-fixture dev` | Starts the fixture Vite dev server |
| `pnpm --filter @matrix-ui/consumer-fixture test:installed` | Runs the fixture Vitest browser suite using `vitest.config.ts` |
| `pnpm --filter @matrix-ui/consumer-fixture typecheck` | `tsc -b --pretty false` |
| `pnpm --filter @matrix-ui/consumer-fixture build` | `tsc -b && vite build` |

The Vitest config includes `tests/**/*.test.ts` and `tests/**/*.test.tsx`, uses headless Playwright Chromium and loads `tests/installed-stories/setup.ts`. The current fixture has 62 component test files, 4 accessibility test files, 3 integration test files and 1 installed-story test file.

Run the full fixture suite or one test file:

```powershell
pnpm test:installed
pnpm --filter @matrix-ui/consumer-fixture exec vitest run --config vitest.config.ts tests/components/button.test.tsx
pnpm --filter @matrix-ui/consumer-fixture exec vitest run --config vitest.config.ts tests/components/separator.test.tsx
```

## 6. Installed-source parity helper

```powershell
pnpm fixture:verify
```

The helper runs repository-specific registry validation with inventory enabled and checks that the fixture's expected installed UI files match canonical registry source after the configured consumer install transformation (consumer alias mapping and the accepted `use client` directive handling). It checks the 62 registered UI items present in the fixture. It does not install components and does not replace browser tests.

## 7. matrix-ui custom component lifecycle

The `registry/ui/` category is reserved for shadcn-aligned upstream UI components. Do not scaffold new matrix-ui components into that directory. The custom-component lifecycle commands manage only `registry/components/`.

### Add a custom component

```powershell
pnpm run add component camera-preview-tile
```

The command creates:

- `matrix-ui/registry/components/<name>.tsx` — canonical matrix-ui source;
- `storybook/stories/components/<name>/<name>.stories.tsx` — Storybook story;
- `tests/consumer-fixture/tests/components/<name>.test.tsx` — consumer fixture test;
- a sorted item entry in `matrix-ui/registry/components/registry.json`.

Names must be lowercase kebab-case, begin with a letter and use single hyphens between alphanumeric segments. Windows reserved names, globally duplicated registry item names and existing target paths are rejected. The command does not create items in `registry/ui/` and does not install the new item into the consumer fixture.

The generated item starts with lifecycle `draft`. Review its API, implementation, dependency declarations, keyboard and accessibility behavior, test coverage and Storybook state before relying on it.

### Remove a custom component

Preview the exact removal plan first:

```powershell
pnpm run remove component camera-preview-tile --dry-run
```

After reviewing the listed paths, perform the interactive removal:

```powershell
pnpm run remove component camera-preview-tile
```

For a deliberate non-interactive operation, use `--yes` only after reviewing the dry-run:

```powershell
pnpm run remove component camera-preview-tile --yes
```

Removal deletes only source files declared by that component's registry item, its generated Storybook story folder, its consumer fixture test and its entry in `registry/components/registry.json`. The source paths must remain inside `registry/components/` and be namespaced to the component. The Storybook folder may contain only the generated story file; unexpected files cause removal to stop rather than delete unrelated content.

The command never modifies `registry/ui/`, shared dependencies, the root registry includes or already-installed consumer copies. It does not directly edit `matrix-ui/dist/r/`; rebuild generated output after a removal:

```powershell
pnpm registry:build
```

Use `pnpm run add` and `pnpm run remove`, not bare `pnpm add` or `pnpm remove`; those names are pnpm's package-management commands.

## 8. Local registry server and CLI installation

The fixture's registry template is `http://127.0.0.1:4174/r/{name}.json`.

**Terminal A — repository root:**

```powershell
pnpm registry:build
node matrix-ui/scripts/serve-registry.mjs matrix-ui/dist 4174
```

The server binds to `127.0.0.1`, serves the supplied directory and supports GET/HEAD. Keep it running.

**Terminal B — run the CLI from the fixture directory:**

```powershell
Set-Location .\tests\consumer-fixture
pnpm exec shadcn add @matrix-ui/theme --overwrite
pnpm exec shadcn add @matrix-ui/button
```

Install/refresh the neutral `theme` base item before UI items. Replace `button` with the registry item name. The CLI reads the current directory's `components.json`. The fixture's `src/index.css` is the CLI-managed installed copy: do not hand-edit it or use the canonical registry CSS as a runtime import in the consumer app.

Return to the repository root and validate the installed copy:

```powershell
Set-Location ..\..
pnpm --filter @matrix-ui/consumer-fixture typecheck
pnpm test:installed
pnpm --filter @matrix-ui/consumer-fixture build
pnpm fixture:verify
```

Stop Terminal A's server with `Ctrl+C`.

The local server is a development fixture only. The registry manifest currently uses a placeholder homepage and no production host is available.

## 9. Registry add end-to-end test

```powershell
pnpm test:scaffold:e2e
```

This is not read-only. The script creates a unique temporary probe name, checks component-category target paths and the configured local port, snapshots protected fixture files, runs `pnpm run add component <probe>`, builds and validates the registry, starts the loopback registry server, installs the generated item through the shadcn CLI, verifies registry artifacts and installed-source parity, runs Storybook and consumer fixture checks/builds, then restores the original components manifest and protected fixture files, removes probe artifacts and rebuilds clean registry output.

Run it when no other process is changing the fixture or using the configured port. It refuses to overwrite pre-existing probe paths and does not terminate an unknown server. If cleanup fails or the process is interrupted, inspect the worktree and generated output before rerunning.

## 10. Common test recipes

```powershell
# All registry engineering tests
pnpm --filter ./matrix-ui test

# One registry test file
pnpm --filter ./matrix-ui exec vitest run --config vitest.config.ts tests/scaffolder/registry-item-lifecycle.test.ts

# Storybook browser tests
pnpm check:storybook-vitest

# All consumer fixture browser tests
pnpm test:installed

# Report-only and strict theme accessibility audits
pnpm --filter ./matrix-ui theme:accessibility
pnpm --filter ./matrix-ui theme:accessibility:strict

# One consumer component test
pnpm --filter @matrix-ui/consumer-fixture exec vitest run --config vitest.config.ts tests/components/button.test.tsx

# Full root check
pnpm check

# Storybook static build
pnpm build:storybook

# Registry-to-fixture source parity
pnpm fixture:verify

# Full registry-add-to-consumer E2E
pnpm test:scaffold:e2e
```

## 11. Discovery helpers

```powershell
# List workspace packages
pnpm -r list --depth -1

# Print root scripts
(Get-Content .\package.json -Raw | ConvertFrom-Json).scripts

# Inspect package scripts
Get-Content .\matrix-ui\package.json
Get-Content .\storybook\package.json
Get-Content .\tests\consumer-fixture\package.json

# Inspect the root registry manifest and category includes
Get-Content .\matrix-ui\registry.json

# Inspect shadcn add options
pnpm --filter @matrix-ui/consumer-fixture exec shadcn add --help
```

## 12. Commands and capabilities not currently declared

| Command / capability | Current status |
|---|---|
| `pnpm new <ui|component> <name>` | Removed; use `pnpm run add component <name>` for matrix-ui custom components |
| Registry workspace dev/build shortcuts | Not declared |
| `pnpm test:e2e` | Not declared; the maintainer workflow is `pnpm test:scaffold:e2e` |
| Root `pnpm build` | Not declared; use `pnpm build:storybook` or a package-specific build |
| Release/publish workflow | Not implemented in the supplied snapshot |
| Upstream synchronization workflow | Not implemented in the supplied snapshot |
| Stable public registry endpoint | Not available; the current homepage URL is a placeholder |

## 13. Mutation and safety notes

- `pnpm registry:build` deletes and recreates generated `matrix-ui/dist/r/` output.
- `pnpm run add component <name>` creates files and updates only the matrix-ui custom-component manifest.
- `pnpm run remove component <name>` interactively deletes the item's generated files and removes its custom-component manifest entry. Use `--dry-run` to preview and `--yes` only for reviewed non-interactive removal.
- `pnpm test:scaffold:e2e` temporarily creates, installs and removes a probe component, then rebuilds registry output.
- `pnpm exec shadcn add ...` modifies the consumer fixture source tree and may update package metadata/lockfile.
- `pnpm fixture:verify`, lint, typecheck and test commands are verification operations; they do not intentionally scaffold or install an item.
- Do not publish the current unfiltered registry output as a production release. The current lifecycle labels do not control shadcn build inclusion.
