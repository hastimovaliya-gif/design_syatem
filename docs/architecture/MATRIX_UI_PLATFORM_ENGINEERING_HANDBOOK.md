# Matrix UI Platform Engineering Handbook

**Document ID:** `MATRIX-UI-PLATFORM-HANDBOOK`<br>
**Applies to:** `matrix-ui-platform`<br>
**Product:** Matrix UI<br>
**Registry identity:** `matrix-ui`<br>
**Consumer namespace:** `@matrix-ui`<br>
**Snapshot:** 10 December 2026

---

## 1. Purpose and how to use this handbook

This handbook describes the implementation and engineering rules for the current Matrix UI repository. It is for maintainers and contributors working on registry items, theme CSS, build/validation scripts, Storybook, consumer-fixture tests and platform documentation.

It explains:

1. what the platform owns and what belongs to consuming products;
2. how the pnpm workspaces and registry source are organized;
3. how registry manifests, dependencies, aliases and lifecycle metadata work;
4. how to build, validate, test and scaffold an item;
5. what the current theme and component release gates do and do not prove;
6. which capabilities are implemented and which remain future work.

### 1.1 Normative language

- **MUST / MUST NOT:** mandatory platform requirement.
- **SHOULD / SHOULD NOT:** default engineering practice; an exception requires maintainer approval and a recorded reason.
- **MAY:** optional practice that does not change the registry contract.

### 1.2 Current code and this handbook

The checked-in source, manifests, package files, workspace catalog and lockfile define executable behavior. This handbook documents that behavior and adds clearly labeled contributor rules. If a command or feature is not present in the manifests/scripts, it must not be described as implemented.

The current snapshot does not contain `.github/workflows/`, a production release workflow, an upstream-sync workflow, a public registry host or a production draft/experimental filter. Do not infer these capabilities from future policy descriptions.

## 2. What Matrix UI is

Matrix UI is a source-distribution design system built on the official shadcn registry protocol. The shadcn CLI installs selected source files into a consumer application and installs the dependencies declared in the registry item. The consumer owns those files after installation; Matrix UI maintains the canonical source and release policy.

Matrix UI is not currently distributed as one published npm runtime component package. The `matrix-ui/` directory is a private workspace for registry tooling and authoring.

### 2.1 Platform responsibilities

The platform owns:

- canonical registry source under `matrix-ui/registry/`;
- root and category registry manifests;
- the theme CSS input, theme item template and generator;
- exact npm and internal registry dependency declarations;
- custom registry validation and inventory scripts;
- the UI component scaffolder and disposable scaffold E2E runner;
- Storybook source stories and preview configuration;
- the private CLI-installed consumer fixture and its browser tests;
- platform documentation and release governance.

### 2.2 Consumer responsibilities

A consuming product owns its application routing, pages, business rules, APIs, authentication, authorization, domain state, deployment and product-specific composition. Those concerns MUST NOT be added to generic registry components.

### 2.3 Why source distribution

The registry model lets a product install selected source files, inspect them and own them locally. The trade-off is that The platform must maintain strict source, dependency and upgrade governance, and each consumer must test installed copies as application source.

## 3. Current repository and workspace architecture

The pnpm workspace includes exactly three paths:

- `matrix-ui`;
- `storybook`;
- `tests/consumer-fixture`.

Current high-level structure:

```text
matrix-ui-platform/
├── matrix-ui/
│   ├── registry/
│   │   ├── base/
│   │   ├── blocks/
│   │   ├── components/
│   │   ├── fonts/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── ui/
│   ├── tokens/
│   ├── scripts/
│   ├── tests/
│   ├── registry.json
│   ├── components.json
│   ├── registry-validation.config.json
│   ├── package.json
│   ├── tsconfig.json
│   └── vitest.config.ts
├── storybook/
│   ├── .storybook/
│   ├── stories/
│   ├── src/
│   ├── package.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── tests/consumer-fixture/
│   ├── src/
│   ├── tests/
│   ├── components.json
│   ├── package.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── docs/
├── COMMANDS.md
├── LOCAL_SETUP.md
├── package.json
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

### 3.1 Root workspace

The root `package.json` is private, uses ESM, pins `pnpm@12.23.0`, and declares Node `>=26.13.1 <27`. The root `pnpm-workspace.yaml` defines a flat package catalog and enables install scripts only for `esbuild`; `workerd` is explicitly disallowed by the current workspace settings.

The three package identities are:

| Path | Package name | Purpose |
|---|---|---|
| `matrix-ui/` | `./matrix-ui` | Registry authoring, build, validation and tests |
| `storybook/` | `@matrix-ui/storybook` | Component stories and documentation |
| `tests/consumer-fixture/` | `@matrix-ui/consumer-fixture` | Independent CLI-installed consumer validation |

### 3.2 Source dependency direction

- `matrix-ui/registry/` is the only canonical installable source location.
- Storybook imports canonical source through configured aliases.
- The consumer fixture imports its installed copies through consumer aliases.
- Platform scripts read registry source and manifests; generated output is not a source of truth.
- Consumer applications live in separate repositories and do not depend on this repository at runtime.

The fixture MUST NOT point its source aliases at `matrix-ui/registry/`; doing so would bypass the CLI installation contract the fixture is intended to test.

## 4. Toolchain and dependency baseline

The root package catalog, workspace manifests and lockfile are authoritative. Current baseline:

| Tool/package | Version |
|---|---:|
| Node.js | `26.13.1` (`>=26.13.1 <27` engine) |
| pnpm | `12.23.0` |
| React / React DOM | `19.3.1` |
| TypeScript | `5.9.3` |
| Vite | `8.4.0` |
| `@vitejs/plugin-react` | `6.3.0` |
| Tailwind CSS / `@tailwindcss/vite` | `4.3.5` |
| shadcn CLI | `4.23.1` |
| `@base-ui/react` | `1.9.0` |
| Storybook packages/addons | `10.6.9` |
| Vitest / browser packages | `5.1.2` |
| Playwright | `1.65.1` |
| `@testing-library/react` | `16.3.3` |
| `@testing-library/dom` | `10.4.2` |
| axe-core | `4.14.1` |
| `class-variance-authority` | `0.7.1` |
| `cn` | `0.5.2` |
| `lucide-react` | `0.487.0` |
| PostCSS | `8.5.23` |
| semver | `7.7.2` |
| ESLint | `9.39.5` |
| typescript-eslint | `8.74.0` |

Do not use `latest`, wildcard or range versions for dependencies declared in registry item JSON. The registry validator requires exact semantic versions and checks them against the root pnpm catalog. A workspace package may use `catalog:`; a registry item must contain an ordinary exact `package@version` string.

### 4.1 Adding or updating dependencies

1. Confirm the dependency is needed by platform tooling or an installable item.
2. Prefer an existing dependency if it already provides the capability.
3. Select an exact version and add it to the root catalog.
4. Add it to the owning workspace manifest with pnpm and the catalog where appropriate.
5. Add the exact version to each registry item that imports it.
6. Update the root lockfile through pnpm.
7. Run lint, typecheck, tests, registry validation/build and relevant consumer checks.
8. Review licensing and security impact before adopting it.

A catalog bump does not automatically update registry item JSON; both declarations must be kept in sync.

### 4.2 License and security status

The root script `license:audit` invokes `license-checker`, while the root manifest declares `@lizenz/checker`. This executable/package pairing is not confirmed from the checked-in manifests alone. The script is not a verified complete license gate. Do not claim transitive SPDX evaluation or a blocking compliance policy is implemented without further validation.

The supplied repository snapshot does not contain a security scanning workflow or a CI configuration. Dependency advisory review, vulnerability triage and license compliance remain explicit release-readiness work.

## 5. Registry identity, manifests and inventory

### 5.1 Root registry manifest

`matrix-ui/registry.json` declares:

- registry schema: `https://ui.shadcn.com/schema/registry.json`;
- registry name: `matrix-ui`;
- homepage: currently `https://registry.matrix-ui.example.com` (placeholder);
- explicit `include` entries for nine category manifests.

The nine category manifests are `base`, `fonts`, `ui`, `blocks`, `components`, `hooks`, `lib`, `styles` and `pages`. Empty categories are intentionally present as manifests and are not evidence that those item types are implemented.

### 5.2 Current inventory

| Category | Count | Items/lifecycle |
|---|---:|---|
| `registry:base` | 1 | `theme` — `experimental` |
| `registry:ui` | 62 | All `draft` |
| `registry:hook` | 2 | `use-mobile`, `use-highlighted-code` — both `draft` |
| `registry:lib` | 2 | `utils` — `stable`; `highlighter` — `draft` |
| `registry:font` | 0 | Empty manifest |
| `registry:block` | 0 | Empty manifest |
| `registry:component` | 0 | Empty manifest |
| `registry:style` | 0 | Empty manifest |
| `registry:page` | 0 | Empty manifest |
| **Total** | **67** | — |

All current items use ownership `matrix-source`. Current UI item names are:

`accordion`, `alert-dialog`, `alert`, `aspect-ratio`, `attachment`, `avatar`, `badge`, `breadcrumb`, `bubble`, `button-group`, `button`, `calendar`, `card`, `carousel`, `chart`, `checkbox`, `code-block`, `collapsible`, `combobox`, `context-menu`, `dialog`, `direction`, `drawer`, `dropdown-menu`, `empty`, `field`, `hover-card`, `input-group`, `input-otp`, `input`, `item`, `kbd`, `label`, `marker`, `menubar`, `message-scroller`, `message`, `native-select`, `navigation-menu`, `pagination`, `popover`, `progress`, `questionnaire`, `radio-group`, `resizable`, `scroll-area`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `slider`, `spinner`, `switch`, `table`, `tabs`, `textarea`, `toast`, `toggle-group`, `toggle`, `tooltip`, `trace`.

`command` is not present in the current included UI manifest. Although `cmdk` exists in the registry workspace dependency graph, no `command` registry item is currently included.

### 5.3 Registry item fields

Registry items use the official shadcn schema and relevant metadata:

- `name`, `type`, `title`, `description` identify the item;
- `files[]` defines category-relative source paths, item file types and consumer target aliases;
- `dependencies[]` declares exact npm packages;
- `registryDependencies[]` declares other registry items or permitted external references;
- `cssVars` and `css` are used by the base theme item;
- `meta.matrix.owner`, `ownership` and `lifecycle` hold repository governance metadata.

The official schema and CLI remain authoritative for valid registry JSON. Do not add arbitrary custom fields outside the agreed metadata namespace.

### 5.4 Lifecycle metadata is not a build filter

The validator recognizes `draft`, `experimental` and `stable`. It requires story and consumer-test coverage for applicable UI/component items whose lifecycle is `experimental` or `stable`; draft items may be incomplete but must still satisfy manifest, dependency, source and ownership validation.

The shadcn build command does not apply the custom lifecycle field as a release filter. Since the root manifest currently includes every category manifest, the current build emits draft and experimental items. A production release must add and test an explicit release selection/filter before publishing.

### 5.5 Ownership values and upstream policy

The custom validator and `registry-validation.config.json` support:

- `matrix-source`: The platform owns local canonical source;
- `upstream-forward`: files-less pointer to an immutable external HTTPS registry item;
- `matrix-composition`: Matrix UI-owned composition protected from upstream replacement.

The policy requires explicit allowlisting and immutable source provenance for future mirror synchronization. Current inventory contains only `matrix-source` items. No upstream-sync workflow or allowlist file is present in this snapshot.

## 6. Validation and registry build

### 6.1 Official and custom validation

`pnpm --filter ./matrix-ui registry:validate` runs:

1. `shadcn registry validate` for official protocol/schema validation;
2. `node scripts/validate-registry.mjs` for repository-specific checks.

The custom validator uses the root manifest and category manifests, `registry-validation.config.json`, root pnpm catalog and `matrix-ui/tsconfig.json` aliases. It checks areas including:

- explicit and valid category-manifest inclusion;
- globally unique registry item names;
- valid ownership and lifecycle metadata;
- item source-file existence, relative safe paths and path containment;
- exact npm dependency versions and root catalog parity;
- internal registry dependency resolution;
- restricted/unsupported imports and declarations of imported packages;
- consumer alias usage for registry source imports;
- canonical Storybook import routes;
- required Storybook/consumer tests for applicable `experimental` and `stable` UI/component items;
- ownership semantics for forwarded external registry items.

The official validator checks the shadcn protocol; the custom validator must not redefine that protocol.

### 6.2 Registry build sequence

From the repository root:

```powershell
pnpm registry:build
```

The registry workspace `registry:build` script performs:

1. `pnpm theme:build`;
2. official and custom registry validation;
3. removal of `matrix-ui/dist/r/`;
4. `shadcn build registry.json --output ./dist/r`.

The output contains the registry index and one JSON file per registered item. Current source inventory generates 67 item JSON files plus `registry.json`. This local build is not a published release.

Never edit `matrix-ui/registry/base/registry.json` or `matrix-ui/dist/r/` manually. `registry/base/registry.json` is generated from `registry/base/registry.template.json` and the canonical theme CSS.

### 6.3 Local registry server

`matrix-ui/scripts/serve-registry.mjs` serves a directory over HTTP, binds to `127.0.0.1`, supports GET and HEAD, validates requested paths and sets content type/security headers. The fixture uses:

```text
http://127.0.0.1:4174/r/{name}.json
```

The server is for local consumer validation only. It is not a production host or an access-controlled release service.

## 7. Theme architecture and current status

### 7.1 Source and build chain

- Figma is the design-authoring environment.
- `matrix-ui/tokens/theme.css` is the canonical neutral shadcn/Tailwind v4 web CSS input for the experimental `theme` base item.
- `matrix-ui/registry/base/registry.template.json` is the base-item template.
- `matrix-ui/scripts/theme-css-contract.mjs` validates CSS structure and semantic wiring.
- `matrix-ui/scripts/build-theme-registry.mjs` extracts theme, Light and Dark variables and writes the generated base registry manifest.
- Storybook imports the canonical CSS through `storybook/src/styles/globals.css`.
- The consumer fixture has its own Tailwind/shadcn stylesheet and consumes the theme through CLI installation.

### 7.2 Structural contract

The theme CSS must contain exactly one top-level `@theme inline`, one `:root` and one `.dark` block. The current contract requires the same core semantic tokens in both modes and the corresponding Tailwind mappings. Each `--color-*` mapping must point to a semantic CSS variable present in both modes. The standard shadcn radius scale must be derived from `--radius` using the values enforced by the contract script.

This check proves structural integrity only. It does not calculate contrast or verify rendered component appearance.

### 7.3 Current semantic scope

The theme provides semantic background, foreground, card, popover, primary, secondary, muted, accent, destructive, warning, success, border, input and ring roles, together with sidebar, chart and radius tokens. It does not define an `info` token pair. The theme does not bundle font assets or define branded font families, typography utility scales or custom shadow scales. Those concerns remain outside the base theme contract unless they are introduced through a separately reviewed design-system decision.

### 7.4 Current accessibility findings

`matrix-ui/scripts/theme-accessibility-audit.mjs` supports report-only and `--strict` modes. It calculates selected semantic text pairs against a 4.5:1 threshold and focus/graphical pairs against a 3:1 threshold. It also reports border/input boundary diagnostics against representative surfaces.

The latest report-only audit snapshot — 10 December 2026 — reports:

| Check | Evaluated | Result |
|---|---:|---|
| Semantic text pairs | 26 | All pass the 4.5:1 normal-text reference |
| Rendered focus-indicator token pairs | 6 | All pass the 3:1 non-text reference |
| Additional focus-token reference pairs | 2 | Both pass the 3:1 reference |
| Chart graphical pairs | 20 | All pass the 3:1 reference |
| Required failures | 0 | None reported |
| Unverified required checks | 0 | None reported |
| Component boundary diagnostics | 12 | Contextual review only |

The latest confirmed installed-consumer Chromium run passed 86 tests across 70 files. The browser suite verifies that the CLI-installed fixture stylesheet matches the canonical theme's Light and Dark semantic declarations and reports all 12 component-boundary comparisons, including border against popover in both modes.

The 12 border/input combinations remain contextual review items, not automatic WCAG failures: WCAG 1.4.11 applies when the boundary is necessary to identify a control or state. Keep each result documented and review the actual rendered component; do not alter theme tokens only to force every diagnostic to 3:1.

Run the strict gate as part of release review. It fails when a required contrast pair fails or cannot be evaluated:

```powershell
pnpm --filter ./matrix-ui theme:accessibility:strict
```

Token calculations do not prove complete WCAG conformance; keep axe, rendered component checks, keyboard/manual review, zoom/reflow and assistive-technology validation as applicable. The `theme` base item remains `experimental` until design-owner approval and all applicable release gates pass.

## 8. Component engineering contract

### 8.1 Canonical source and target paths

Current category targets are derived from registry metadata and the `components.json` aliases. For UI items, canonical source lives at `matrix-ui/registry/ui/<name>.tsx` and the consumer target is generally `@ui/<name>.tsx`. Hooks and libraries use their respective category folders and aliases.

Source files are relative to the category manifest that declares them. They must resolve inside the `matrix-ui/` registry workspace. Symlinks that escape the package are rejected by the custom validator.

### 8.2 Component responsibilities

A registry component SHOULD:

- provide a neutral, reusable API;
- use semantic HTML and Base UI primitives where the component requires complex interaction semantics;
- keep visual styling theme-aware through semantic tokens;
- expose typed props and variants;
- preserve native behavior unless an accessible wrapper is necessary;
- compose through documented subcomponents or slots where appropriate;
- avoid product-specific data, routes, API calls, auth state and business rules;
- avoid unnecessary runtime dependencies;
- support controlled/uncontrolled patterns only where appropriate to the primitive contract.

For variants, use the existing `class-variance-authority` pattern where it materially improves API clarity. Use the canonical `cn` utility for class composition and conflict resolution when a registry item declares it as a dependency. Do not add a dependency merely for convention if the component does not use it.

### 8.3 Accessibility requirements for item review

Before an item is promoted from `draft`, review:

- semantic element and correct role;
- accessible name, label and description relationships;
- keyboard operation and focus order;
- focus visibility and focus management for overlays;
- disabled, loading, error and selected states;
- contrast of text, icons, boundaries and indicators in Light and Dark themes;
- pointer/touch target behavior where relevant;
- reduced motion and animation behavior where relevant;
- RTL/logical-direction behavior where relevant;
- screen-reader behavior for non-trivial composite interactions.

Axe checks are useful but are not a substitute for keyboard and manual review. A component test passing does not automatically mean the component is WCAG conformant.

### 8.4 Source style and TypeScript

`matrix-ui/tsconfig.json` enables `strict: true`, `noEmit: true` and bundler module resolution. It defines the registry aliases used by the custom validator. Keep import casing consistent across Windows and case-sensitive environments.

The repository's ESLint configuration includes ESLint recommended rules, typescript-eslint recommended rules and React Hooks recommended rules. There is no configured maximum file length, cyclomatic-complexity threshold or component LOC limit in the supplied configuration. Reviewers may request decomposition for cohesion, readability and testability, but do not describe an unenforced numeric limit as an existing gate.

Use the existing naming patterns:

- registry UI source: lower-case kebab-case file names, `.tsx`;
- hooks: `use-<name>.ts` where no JSX is required;
- utilities: descriptive lower-case file names under `registry/lib/`;
- story: `storybook/stories/ui/<name>/<name>.stories.tsx`;
- consumer component test: `tests/consumer-fixture/tests/components/<name>.test.tsx`.

The current scaffolder enforces the UI item name pattern and creates only UI items.

### 8.5 Dependency and import rules

- Registry item `dependencies` must be an array of exact `package@version` strings.
- The exact item dependency version must exist in and match the root pnpm catalog.
- Internal `@matrix-ui/<name>` registry dependencies must point to an item in an included category manifest.
- Source imports from external npm packages must be declared by the item or allowed by the host peer allowlist.
- Registry source uses configured consumer aliases rather than importing by the `@matrix-ui/` registry namespace.
- Node built-ins, Next.js, `server-only` and React server rendering imports are prohibited in installable registry source by the current validator.
- Do not reference moving upstream branches such as `main`, `master` or `latest` for forwarded sources.

## 9. Component scaffolder

Root command:

```powershell
pnpm new ui <component-name>
```

The current script supports only the `ui` category. It validates lower-case kebab-case names, rejects Windows reserved names, checks global registry name uniqueness, validates target directories and refuses to overwrite existing paths.

It creates:

1. `matrix-ui/registry/ui/<name>.tsx`;
2. `storybook/stories/ui/<name>/<name>.stories.tsx`;
3. `tests/consumer-fixture/tests/components/<name>.test.tsx`;
4. a sorted item entry in `matrix-ui/registry/ui/registry.json`.

The generated item is marked `draft`, declares the current `utils` registry dependency and provides a minimal source/story/test starter. It does not install the generated item into the fixture and does not create an `installed-stories` test. There is no `--dry-run` flag in the current parser.

After scaffolding:

1. replace the minimal implementation with the intended component API and behavior;
2. review exact npm and registry dependencies;
3. expand the Storybook story and consumer browser tests;
4. run `pnpm --filter ./matrix-ui check`;
5. run `pnpm registry:build`;
6. install the item from the local registry into the fixture;
7. run fixture tests, typecheck and build;
8. run `pnpm fixture:verify`;
9. complete item-level accessibility and lifecycle review.

## 10. Storybook

Storybook is the component development and documentation surface. Its configuration uses `@storybook/react-vite` and the Docs, A11y and Vitest addons.

`.storybook/main.ts` maps Storybook aliases to canonical source under `matrix-ui/registry/`. `.storybook/preview-annotations.tsx` exposes theme (`light`/`dark`), direction (`ltr`/`rtl`) and locale (`en`/`ar`/`hi`) toolbar controls and applies document globals to `document.documentElement`, allowing portalled content to inherit them.

The current story tree contains:

- Button;
- Separator;
- semantic theme preview.

This is partial documentation coverage, not a story for every registry item. The A11y addon setting is `test: "todo"`, so its checks are not configured as a blocking test gate.

Commands:

```powershell
pnpm dev
pnpm check:storybook-vitest
pnpm build:storybook
pnpm --filter @matrix-ui/storybook lint
```

`pnpm dev` starts Storybook on port `6006`. `pnpm --filter @matrix-ui/storybook dev` starts the separate Vite app server.

## 11. Consumer fixture and test ownership

### 11.1 Fixture rules

`tests/consumer-fixture/` is a private Vite + React + TypeScript app. It has its own package manifest, `components.json`, CSS entry point, aliases and Vitest browser configuration. Its registry URL is the loopback template `http://127.0.0.1:4174/r/{name}.json`.

The fixture uses installed component copies under `src/components/ui/`. Its aliases MUST NOT point directly to canonical registry source.

### 11.2 Current test inventory

| Test area | Test files |
|---|---:|
| registry engineering tests | 7 |
| Consumer UI component tests | 62 |
| Consumer accessibility tests | 4 |
| Consumer integration tests | 3 |
| Consumer installed-story tests | 1 |
| Storybook story files | 3 |

The 62 consumer UI test files cover the currently registered UI item names. The installed-story test covers the semantic theme preview; Button and Separator behavior are covered by their component tests. The test counts do not imply exhaustive variant/state coverage for every component.

### 11.3 Fixture parity helper

`pnpm fixture:verify` runs custom registry validation with inventory enabled and compares registered UI source files with the fixture copies after applying consumer alias transformation and handling the observed leading client directive behavior. It is a read-only parity check and does not install missing files.

### 11.4 Scaffold end-to-end workflow

`pnpm test:scaffold:e2e` creates a uniquely named temporary UI item, builds and validates it, starts the local registry server, installs it through the shadcn CLI, runs Storybook/consumer checks and restores protected files/manifests. The runner reads the fixture URL from its `components.json`, checks the configured port is available and does not terminate an unknown process. This workflow performs temporary writes and is not part of the standard root `pnpm check`.

## 12. Quality commands and what they cover

### 12.1 Root check

```powershell
pnpm check
```

The root script runs:

1. `pnpm --filter ./matrix-ui check`;
2. Storybook typecheck;
3. Storybook Vitest browser project;
4. consumer fixture browser tests.

The registry workspace `check` script runs lint, typecheck, tests and registry validation.

### 12.2 Additional checks

Run explicitly when needed:

```powershell
# Build registry output
pnpm registry:build

# Verify all installed UI files against canonical source
pnpm fixture:verify

# Consumer fixture typecheck and production build
pnpm --filter @matrix-ui/consumer-fixture typecheck
pnpm --filter @matrix-ui/consumer-fixture build

# Storybook lint and static build
pnpm --filter @matrix-ui/storybook lint
pnpm build:storybook

# Strict theme contrast audit
pnpm --filter ./matrix-ui exec node scripts/theme-accessibility-audit.mjs --strict

# Disposable scaffold-to-consumer E2E
pnpm test:scaffold:e2e
```

The root `pnpm check` does not include these additional operations unless separately listed in its script.

## 13. Local onboarding and common workflow

1. Install Node `26.13.1` and pnpm `12.23.0`.
2. Run `pnpm install --frozen-lockfile`.
3. Install Chromium with `pnpm exec playwright install chromium`.
4. Start Storybook with `pnpm dev`.
5. Before making a registry change, identify the owning source, manifest and tests.
6. Make source, manifest, story and consumer test changes together as applicable.
7. Run the registry workspace check, registry build and relevant consumer checks.
8. Review all generated output and dependency changes.
9. Update documentation when commands, behavior, schema, ownership or release status changes.

See [Local Setup](../../LOCAL_SETUP.md) and [Command Reference](../../COMMANDS.md) for command-level instructions.

## 14. Security and supply-chain boundaries

- Keep `.env` files, credentials, certificates and private keys out of the repository.
- Keep registry source paths relative and inside the package; the custom validator enforces path containment and rejects unsafe imports.
- Declare exact dependency versions for registry items and keep the root lockfile authoritative.
- Review package license and provenance before adding dependencies.
- Do not consume upstream sources from moving branches.
- Do not publish an unfiltered registry build while draft/experimental items are included.
- Do not expose the loopback fixture server as a public endpoint.
- Consumer applications own deployment security headers and CSP policy. canonical source should avoid unsafe dynamic execution and unnecessary inline-style/script patterns, but the repository does not currently provide a centralized CSP implementation or consumer deployment policy.

## 15. Current release-readiness gaps

The following are not implemented or not approved in the supplied snapshot:

| Area | Current state | Required before production release |
|---|---|---|
| Public registry host | Placeholder homepage only | Operational HTTPS host, access policy and availability checks |
| Immutable publishing | No release workflow | Versioned immutable registry paths, integrity/provenance and release review |
| Lifecycle release filter | Build includes every included category item | Explicit tested stable-item allowlist |
| CI/CD | No `.github/workflows/` in snapshot | Automated install, validation, tests, build and required checks |
| Theme accessibility | Latest report-only snapshot: 0 required failures; 12 contextual boundary reviews | Passing strict audit, all boundary decisions documented, design-owner approval and rendered/manual review |
| Storybook inventory | Three story files | Item stories and docs for promoted items |
| Component promotion | 62 UI items remain draft | Item-level API, accessibility, Storybook and consumer acceptance |
| Upstream synchronization | Policy configuration only | Curated allowlist, immutable source provenance, review PR workflow |
| License audit | Script/executable relationship unverified | Reliable package-level license report and enforced policy |
| Consumer framework matrix | Vite + React fixture only | Explicit support and test matrix for each supported build/SSR framework |

Do not describe any row as complete until the implementation and acceptance evidence exist.

## 16. Architecture and reference principles

Matrix UI aligns its registry protocol with official shadcn conventions and may learn from external registries/design systems. Reference implementations are inputs for evaluation, not templates to copy wholesale. Preserve the official registry schema, prefer accessible composable primitives, keep dependency declarations explicit, separate canonical source from documentation and validate through an independent consumer fixture.

Architecture decisions that change distribution, package boundaries, theme source, supported framework profiles, ownership or lifecycle semantics should be recorded as ADRs under `docs/architecture/adr/` before implementation is treated as a new platform contract.

## 17. Glossary

| Term | Meaning |
|---|---|
| Canonical source | installable source maintained by this repository under `matrix-ui/registry/` |
| Registry item | Manifest-defined installable unit and metadata |
| Root registry manifest | `matrix-ui/registry.json`, which includes category manifests |
| Category manifest | `registry/<category>/registry.json` |
| Registry dependency | Another installable registry item referenced by an item |
| npm dependency | Package dependency installed by the consumer package manager |
| Consumer fixture | Private test application that validates actual CLI-installed copies |
| Lifecycle | custom registry metadata value: `draft`, `experimental` or `stable` |
| Ownership | custom registry metadata that records source ownership and synchronization boundary |
| Theme base item | The `registry:base` item that carries theme CSS variables and CSS |
| Immutable release | Published registry content that cannot be changed after release |
| Source parity | Equality between canonical source and fixture-installed files after the agreed install transform |

---

**Document maintenance:** Update this handbook whenever workspace paths, scripts, manifests, validation behavior, lifecycle policy, theme requirements, consumer fixture configuration or release readiness changes. Keep the README, Local Setup Guide, Command Reference, Consumer Integration Standard and affected ADRs aligned with the same current repository state.
