# CI/CD

All automation lives in `.github/` and runs on GitHub Actions.

## Workflows

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| `ci.yml` | PRs, push to `main`, manual | Quality gate for every change |
| `scaffold-e2e.yml` | PRs touching `matrix-ui/**` or the fixture, nightly 02:00 UTC, manual | Add -> build -> install -> validate -> cleanup lifecycle test |
| `release.yml` | `v*` tags, manual | Full verification, then a **pre-release** after manual approval |
| `dependabot.yml` | Weekly | GitHub Actions and npm dependency updates |

Shared setup (pnpm, Node from `.nvmrc`, frozen-lockfile install, Playwright cache) is the composite action `.github/actions/setup`.

## `ci.yml` jobs

| Job | Runs |
| --- | --- |
| `quality` | `pnpm --filter ./matrix-ui check` (lint, typecheck, unit tests, registry validation), Storybook lint + typecheck, fixture typecheck |
| `browser-tests` | `pnpm check:storybook-vitest`, `pnpm test:installed` (Playwright Chromium) |
| `build` | `pnpm registry:build`, strict theme accessibility audit, `pnpm fixture:verify`, Storybook build, fixture build; uploads registry + Storybook artifacts |
| `license-audit` | `pnpm license:audit` - **non-blocking** (documented as an unverified helper) |
| `ci-success` | Aggregates the required jobs; use this as the single required status check |

These cover the gates the root `pnpm check` skips (Storybook lint/build, fixture typecheck/build, registry build, `fixture:verify`, strict a11y audit).

## One-time GitHub setup

1. **Branch protection** on `main`: require a PR, require the `CI Success` status check, require branches to be up to date.
2. **Environment** `release` (Settings -> Environments): add required reviewers. The publish job waits for approval.
3. Workflow permissions: Settings -> Actions -> General -> default `Read repository contents`.

## Releasing

```bash
git tag v0.1.0
git push origin v0.1.0
```

`release.yml` runs the full verification, waits for approval, then creates a GitHub **pre-release** with `registry-dist.tar.gz` and `storybook-static.tar.gz`.

> The registry still contains `draft`/`experimental` items and there is no approved production registry host or release filter (see README). The release workflow therefore does not deploy the registry anywhere.

## Not yet implemented

- Hosted deployment of Storybook (per-PR previews and production) - pending a hosting decision.
- Publishing the registry to a production host - pending a release filter and approval.
- `CODEOWNERS` - add once team handles are known.