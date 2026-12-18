# Matrix UI Consumer Integration Standard

**Document ID:** `MATRIX-UI-CONSUMER-STANDARD`<br>
**Applies to:** Applications consuming the `@matrix-ui` registry<br>
**Registry namespace:** `@matrix-ui`<br>
**Current implementation snapshot:** 10 December 2026<br>
**Status:** Integration policy and local fixture guide. Production adoption is blocked until Matrix UI publishes an approved stable release and an operational immutable HTTPS registry endpoint.

---

## 1. Purpose and current release status

This document defines how an application is expected to install, configure, validate, update and own canonical source. Consumer teams must not invent a separate integration model without approval from the platform owner.

Matrix UI distributes source through a shadcn-compatible registry. The shadcn CLI writes selected component files into the consuming application's repository and installs the dependencies declared by each registry item. The consuming application owns the installed copies; the platform repository owns canonical source and release governance.

### 1.1 Production integration is not currently available

The supplied repository state does not provide:

- an operational public registry host;
- a published immutable stable registry release;
- a production release manifest or compatibility notice;
- a release/publish workflow;
- a production filter that excludes `draft` and `experimental` items from the shadcn build.

The homepage in `matrix-ui/registry.json` is `https://registry.matrix-ui.example.com`, which is a placeholder. The fixture endpoint `http://127.0.0.1:4174` is local-only. Neither address is valid for production consumption.

The current registry contains 67 items: one experimental theme, 62 draft UI items, two draft hooks and two libraries (`utils` stable, `highlighter` draft). The official shadcn build currently includes all items referenced by the root manifest; custom lifecycle metadata does not filter the output. Therefore, a successful local registry build is not a release approval.

Applications may use the local fixture workflow for controlled development and validation only. Production rollout must wait for an explicit stable release, published compatibility information and an operational HTTPS endpoint.

## 2. Supported consumer architecture

### 2.1 Consumer responsibilities

The consuming application owns:

- application routes, pages, navigation and layout;
- business rules, domain state and data models;
- authentication, authorization and user sessions;
- API clients, server state and product data;
- application providers and deployment settings;
- product-specific responsive behavior and component composition.

The platform owns reusable component source, neutral APIs, semantic styling contracts, registry metadata, declared dependencies and the released source artifacts.

### 2.2 Current validation profile

The only end-to-end consumer profile present in the repository is the private Vite + React + TypeScript fixture. Its current baseline is:

| Area | Declared baseline |
|---|---|
| Node.js | `26.13.1` for the platform workspace |
| pnpm | `12.23.0` for the platform workspace |
| React / React DOM | `19.3.1` |
| TypeScript | `5.9.3` |
| Vite | `8.4.0` |
| Tailwind CSS | `4.3.5` |
| shadcn CLI | `4.23.1` |
| Base UI | `@base-ui/react@1.9.0` |
| `cn` | `0.5.2` |
| Storybook | `10.6.9` for platform documentation |

This table is the current fixture/platform baseline, not a promise that every consumer framework has been validated. Vite + React is the only profile exercised by the repository's consumer fixture. SSR behavior and other frameworks/build systems require separate compatibility validation before support is claimed.

### 2.3 Platform and consumer boundary

Consumer applications install only items explicitly approved in a future stable release. They must not:

- import canonical files from the Matrix UI repository at runtime;
- point production applications at a developer's local registry server;
- use the `example.com` placeholder as a registry endpoint;
- adopt items solely because they appear in the local registry index;
- sync source directly from an upstream project or moving branch;
- modify generated registry artifacts as a substitute for changing canonical source.

## 3. Registry item lifecycle and release contract

Matrix UI uses the custom lifecycle values `draft`, `experimental` and `stable` in `meta.matrix.lifecycle`.

- `draft` means the item is still a candidate and has not completed the required component review.
- `experimental` means the item may be used for controlled evaluation but is not approved for production.
- `stable` is the intended production-eligible lifecycle after item-level review and release approval.

These are custom registry metadata values. The shadcn CLI does not automatically enforce them. The current root registry build includes all category manifests, so the platform must implement and verify a production release allowlist/filter before publishing. A `stable` item by itself does not mean that a stable registry release has been published.

Ownership metadata values supported by the custom validator are:

- `matrix-source` — source is owned by Matrix UI;
- `upstream-forward` — immutable external registry pointer with no local source files;
- `matrix-composition` — platform composition protected from upstream replacement.

All 67 current items use `matrix-source`. The validation configuration reserves policy for future upstream synchronization, including explicit allowlisting and immutable source provenance. Upstream automation is not currently implemented.

## 4. Non-negotiable consumer rules

1. Install registry items through the shadcn CLI; do not copy files manually from an upstream repository.
2. Keep generated component source in the consuming application's repository and review it like application source.
3. Install the approved theme/base item before UI components that depend on it.
4. Preserve semantic CSS variables and Tailwind v4 integration.
5. Align `components.json` aliases with actual application directories.
6. Keep product-specific logic outside generic shared components.
7. Use exact dependency versions supplied by the registry item and review lockfile changes.
8. Validate keyboard behavior, accessible names, disabled/loading states, focus visibility, Light/Dark appearance and RTL behavior where relevant.
9. Do not patch a published immutable artifact in place; corrections must be delivered as a new release.
10. Do not use the current local fixture server or placeholder URL in a deployed product.

## 5. Local consumer fixture workflow

The private fixture at `tests/consumer-fixture/` is the only consumer application exercised by the repository. Its own `components.json` maps:

```json
{
  "registries": {
    "@matrix-ui": "http://127.0.0.1:4174/r/{name}.json"
  }
}
```

Its UI alias is `@/components/ui`, its stylesheet is `src/index.css`, and its current `components.json` has `rtl: false`.

From the repository root, build the local registry:

```powershell
pnpm registry:build
```

Start the local server in Terminal A:

```powershell
node matrix-ui/scripts/serve-registry.mjs matrix-ui/dist 4174
```

The server binds only to `127.0.0.1` and supports GET/HEAD. It is for the private fixture, not a deployment target.

In Terminal B, run the shadcn CLI from the fixture directory:

```powershell
Set-Location .\tests\consumer-fixture
pnpm exec shadcn add @matrix-ui/button
```

Replace `button` with the desired item. The CLI reads the fixture's local `components.json`.

Return to the repository root and verify:

```powershell
Set-Location ..\..
pnpm --filter @matrix-ui/consumer-fixture typecheck
pnpm test:installed
pnpm --filter @matrix-ui/consumer-fixture build
pnpm fixture:verify
```

Stop the server with `Ctrl+C`. Review source and package changes after any installation or overwrite. Existing fixture copies cover all 62 registered UI items; only refresh items deliberately.

## 6. Consumer project setup after a stable release exists

This section defines the expected shape for future production onboarding. Do not apply a fabricated registry URL or version. The platform owner must provide the actual release endpoint, supported CLI version, compatibility matrix and approved item list.

### 6.1 Required configuration

Initialize or update the consuming application's `components.json` using the pinned shadcn CLI. Preserve existing application configuration and ensure:

- `tsx: true` for the current TypeScript source distribution;
- `tailwind.cssVariables: true`;
- the CSS path points to the application's global Tailwind stylesheet;
- aliases point to the application's actual component, UI, lib and hook folders;
- the `@matrix-ui` registry mapping uses the exact HTTPS URL supplied by the release notice;
- `rtl` reflects the application's approved direction support.

Example shape only:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "base-vega",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/index.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "registries": {
    "@matrix-ui": "<exact HTTPS registry URL supplied by Matrix UI>"
  }
}
```

The example is not a complete config to paste blindly. Keep the target application's existing framework-specific settings and use the exact registry template from the published release.

### 6.2 Tailwind CSS v4 stylesheet

The fixture currently uses the following import pattern:

```css
@import "tailwindcss";
@import "shadcn/tailwind.css";
@import "tw-animate-css";
```

A theme installation adds or updates semantic variables through the shadcn registry CLI. Follow the exact item lifecycle and release instructions, and keep the global stylesheet path in `components.json` synchronized. The current neutral `theme` item is experimental; it is suitable for private fixture validation but is not approved for production consumers. Do not hard-code brand colors in application components where semantic tokens are available.

In the private fixture, `tests/consumer-fixture/src/index.css` is the CLI-managed consumer installation target. After rebuilding the registry, refresh `@matrix-ui/theme` through the local registry CLI with `--overwrite`, then verify that its Light and Dark semantic variables match `matrix-ui/tokens/theme.css`. Do not edit the fixture stylesheet manually or import the registry's canonical theme file into a consuming product at runtime.

### 6.3 Install order

Once an approved stable release is available:

1. install the released base/theme item;
2. install the selected stable UI items;
3. review registry dependencies and npm dependencies installed by the CLI;
4. verify generated targets and aliases;
5. run typecheck, lint, browser tests, accessibility checks and production build.

Do not infer that every item in the current local 67-item index is stable or approved.

## 7. Component usage and styling rules

- Import installed components through the consumer's configured local aliases.
- Keep product wrappers and domain behavior in the consumer repository.
- Use semantic tokens (`background`, `foreground`, `primary`, `muted`, `destructive`, `border`, `ring`, and approved status roles) rather than raw palette values.
- Respect component props and variants; do not fork a shared component for a single page-level layout preference.
- Keep labels, descriptions, errors and accessible names associated with their controls.
- Preserve visible keyboard focus and meaningful disabled/loading states.
- Prefer logical CSS properties and Tailwind logical-direction utilities for RTL-capable UI.
- Apply theme and direction at the application document/root boundary when portalled content must inherit them.

The current experimental neutral `theme` base item defines `success` and `warning` semantic foreground/surface pairs; it does not define `info`. Consumers may use only roles present in the exact theme item installed by the CLI and must not assume that this experimental theme is approved for production.

## 8. Compatibility, upgrade and rollback

When Matrix UI publishes an approved stable release, the release notice must identify the immutable registry URL, supported shadcn CLI version, runtime/framework baseline, item lifecycle and upgrade instructions.

For each upgrade:

1. review the release notes and item/dependency changes;
2. confirm runtime and build compatibility;
3. install/update only the required items;
4. inspect generated source diffs and package-lock changes;
5. run the application's full validation suite;
6. record the Matrix UI release identifier in the application's change documentation.

Do not upgrade a production app to `draft` or `experimental` items. Avoid non-essential upgrades during a release freeze unless the security process requires them.

Because the consumer owns installed source, rollback is performed in the application repository: restore the prior installed files, configuration and dependency lock, then rerun typecheck, tests and production build. Published registry artifacts must remain immutable.

## 9. Consumer troubleshooting

| Symptom | Likely cause | Required action |
|---|---|---|
| `shadcn` command not found | CLI is not installed or command is run outside the project | Install the approved CLI as a dev dependency and run it with the project package manager |
| `@matrix-ui` registry alias is unknown | `components.json` mapping is missing or malformed | Check the `registries` entry and exact namespace |
| `ECONNREFUSED` | Local test server is not running or endpoint is wrong | For fixture validation, start the loopback server; in production, verify the published host with Matrix UI |
| Item JSON returns 404 | Item is absent from the selected release or URL path is incorrect | Check the release item list and exact endpoint |
| CLI writes to the wrong folder | `components.json` aliases do not match the application structure | Correct consumer aliases; do not change registry targets for one app |
| Import works locally but fails in CI | Case mismatch or inconsistent TS/build aliases | Align Vite/framework aliases and TypeScript paths, then rerun clean install/build |
| Component is unstyled | Tailwind v4 plugin/import or global stylesheet path is missing | Verify Tailwind setup and stylesheet imports |
| Theme variables are missing | Base/theme item was not installed or the CSS path is wrong | Verify installation order and `components.json` CSS path |
| Dark mode does not affect portalled content | Theme class is applied to a local wrapper only | Apply the theme to the document/root element used by portal content |
| RTL spacing is incorrect | Physical left/right CSS is used | Prefer logical start/end properties and test the actual RTL direction |
| Peer dependency conflict | Consumer runtime differs from the supported release profile | Compare the release compatibility notice; do not bypass with force flags |
| Axe reports contrast | Foreground/background pair fails in the rendered state | Record the element, computed colors, mode and ratio; resolve through the approved theme/component path |
| CLI reports identical file skipped | Installed file already matches the requested source | Inspect the file; this is usually a no-op |

## 10. Production adoption checklist

Do not approve production integration until every required item is true:

### Release and endpoint

- [ ] Matrix UI has published an approved stable release.
- [ ] The release provides an operational immutable HTTPS registry URL.
- [ ] The release item list excludes `draft` and `experimental` items.
- [ ] The supported CLI, React, TypeScript, Tailwind and framework versions are documented.
- [ ] Release notes identify breaking changes, dependency changes and required consumer actions.

### Installation and source

- [ ] `components.json` uses the exact release URL and approved aliases.
- [ ] The theme/base item is installed before dependent UI items.
- [ ] Registry and npm dependencies are installed and reviewed.
- [ ] Installed source files are included in the application source control.
- [ ] Product-specific behavior remains outside generic shared components.

### Validation and accessibility

- [ ] Typecheck, lint and production build pass.
- [ ] Browser/component smoke tests pass.
- [ ] Keyboard navigation, focus behavior and accessible names are checked.
- [ ] Light and Dark theme behavior is reviewed.
- [ ] RTL behavior is validated where applicable.
- [ ] Required WCAG checks pass or have an approved documented exception.

### Maintenance

- [ ] The application records the Matrix UI release identifier and upgrade notes.
- [ ] The team can restore the previously installed source and dependencies.
- [ ] No production application points to localhost or the example.com placeholder.

## 11. Responsibility and escalation

| Situation | Owner |
|---|---|
| Component API, primitive behavior, registry metadata or dependency declaration | platform maintainers |
| Product routes, business rules, API behavior, authentication or domain state | Consumer application team |
| Reusable capability missing from a shared component | Consumer proposes; platform maintainer reviews canonical support |
| Theme value, contrast or semantic-token issue | Matrix UI design/token owner |
| Registry endpoint, access or release availability | Matrix UI platform/release owner |
| Upstream provenance and synchronization decisions | Matrix UI platform maintainer |
| Framework compatibility uncertainty | Consumer pauses production adoption and requests platform confirmation |
| Security vulnerability in a shared dependency/source item | Consumer security owner and platform maintainer coordinate remediation |

## 12. Consumer vocabulary

| Term | Meaning |
|---|---|
| Consumer app | Independently owned product application that installs canonical source |
| Registry namespace | Prefix such as `@matrix-ui` used by the shadcn CLI |
| Registry item | Manifest-defined source/configuration unit installed by the CLI |
| Base/theme item | Registry item that installs the theme variables and base CSS |
| Registry dependency | Another installable registry item required by an item |
| npm dependency | Package dependency installed by the consumer's package manager |
| Installed copy | Source files written into the consumer repository by the CLI |
| Canonical source | source maintained by this repository from which registry items are built |
| Lifecycle | repository governance metadata: `draft`, `experimental` or `stable` |
| Immutable release | Published registry content that cannot be changed after publication |
| Consumer fixture | Private platform workspace used to test the real consumer installation path |

---

**Governance:** Changes to the namespace, consumer configuration, supported runtime, registry URL contract, release policy or update procedure require Matrix UI platform-owner review and an update to this standard.
