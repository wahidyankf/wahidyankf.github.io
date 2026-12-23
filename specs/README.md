# wahidyankf-www Specifications

The canonical as-built boundaries for `wahidyankf-www` live in [architecture.md](architecture.md), and its executable
behaviour lives in [behaviours/](behaviours/README.md). Fifteen feature files carry the executable scenarios.

The owner application hosts Unit and Integration adapters. `e2e/` owns the browser adapter and depends one-way on the
owner; it owns no feature files.

## Adapters

Three adapters run against this corpus, and they do not all reach the same scenarios.

- **Unit** (jsdom and pure functions)
  - Where: `tests/bdd/`
  - Reaches: Every scenario, with injected seams for OS-facing dependencies.
- **Integration** (local file system and processes, plus the Playwright run against the locally served export)
  - Where: `tests/integration/` and shared adapters for local-boundary scenarios; `e2e/tests/steps/` for browser
    scenarios
  - Reaches: Local-boundary scenarios against isolated real resources, and browser scenarios against the served export.
- **End-to-end**
  - Where: `e2e/tests/steps/`
  - Reaches: Browser scenarios against the served static export, on the scheduled and main workflows.

Scenario-level `@integration-exempt` and `@e2e-exempt` tags document genuine boundary mismatches. A browser alone is not
a mismatch, because a local browser runs at the integration level. `@integration-exempt` needs a real secret as its
reason. `@e2e-exempt` names an alternative proof. Either or both tags may annotate a scenario when each exemption is
independently documented. `./rhino behaviour coverage validate` rejects missing and malformed exemptions, and any
exemption that sits beside a binding at the same level. The semantic implementation review verifies their substance and
confirms Unit remains implemented.

## Targets

The comment above each command says what that target proves.

```sh
# Unit, Integration, E2E rows, exemptions, and bindings are complete.
pnpm run test:behaviour:coverage

# Unit and behaviour together reach the 99% line floor.
pnpm run test:coverage:unit

# The integration adapter reaches the 99% line floor.
pnpm run test:coverage:integration

# The integration level: Vitest integration, then the browser suite against the served static export.
pnpm run test:integration

# The end-to-end level: the browser suite on the scheduled and main workflows.
pnpm run test:e2e
```

## Directory Map

- [Architecture](architecture.md) is the current as-built C4 model, its boundaries, and behaviour traceability.
- [Behaviour](behaviours/README.md) contains the canonical executable Gherkin corpus.
