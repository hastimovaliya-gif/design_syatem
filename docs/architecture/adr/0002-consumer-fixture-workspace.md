# ADR 0002: Place the consumer fixture in the repository-level tests workspace

- **Status:** Accepted
- **Decision date:** 9 December 2026
- **Decision owners:** platform maintainers

## Context

Matrix UI distributes installable source through a shadcn-compatible registry. The platform needs to verify the consumer installation path in an application that is configured independently from the canonical registry source.

The consumer fixture owns its own `components.json`, package manifest, aliases, stylesheet, Vite/Vitest configuration, CLI-installed source copies and consumer-facing tests. Its current registry mapping points to a local loopback registry server used for development and automated verification.

The fixture is not a production product application, a reusable package, a public starter template or a manual component playground. Its purpose is repeatable consumer validation.

## Decision

Place the fixture at `tests/consumer-fixture/` as a private pnpm workspace package named `@matrix-ui/consumer-fixture`.

Keep test ownership aligned with the system under test:

- `matrix-ui/tests/` contains registry validation, inventory, consumer transform, scaffolder and theme engineering tests.
- `tests/consumer-fixture/tests/` contains tests for installed UI source, consumer integration and accessibility behavior.
- `storybook/` owns canonical-source stories and the Storybook browser-test configuration.

The fixture remains an independently configured application workspace even though it is physically located under the repository-level `tests/` directory.

## Rationale

- The directory describes the workspace's test purpose rather than implying it is a production product app.
- Consumer validation remains separate from canonical registry source and registry-internal tests.
- The fixture retains its own React, Vite, shadcn CLI, CSS aliases and browser-test configuration.
- The fixture tests installed copies and does not point aliases directly at canonical registry source.
- The structure follows a registry-project consumer-fixture pattern; it is a platform-specific architectural choice, not a universal shadcn-required directory name.

## Consequences

- The pnpm workspace path is `tests/consumer-fixture`.
- Registry scripts, scaffolder paths, the scaffold E2E runner, test configuration and documentation reference this location.
- The fixture's `components.json` and stylesheet remain independent from the registry package's own configuration.
- A future interactive playground, if required, must be a separate workspace and must not replace or absorb the automated consumer fixture.
- The local loopback registry endpoint is test-only. It is not a production registry host.
