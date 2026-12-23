# wahidyankf-www Browser E2E

This `e2e/` suite executes the owner's canonical [behaviour corpus](../specs/behaviours/) against the static export
(`pnpm run build`, served locally via `pnpm run start`). It owns no separate features, unit layer, integration layer, or
numeric coverage threshold.

One set of step files runs at two levels, selected by `WAHIDYANKF_WWW_TEST_LEVEL`:

- `integration` (`pnpm run test:integration`, the pull-request gate) runs every scenario that is not tagged
  `@integration-exempt` or `@e2e-exempt`, against the locally served export.
- `e2e` (`pnpm run test:e2e`, the main and scheduled workflows) runs every scenario that is not tagged `@e2e-exempt`.

Scenarios tagged `@e2e-exempt` are local-only and run under Vitest at the integration level. They are excluded only
after `./rhino behaviour coverage validate` accepts their structured reason and alternative proof. Every other scenario
must generate with exact Playwright bindings; missing steps fail generation. Both higher-layer exemptions may annotate
one scenario when each has its own valid justification; Unit has no exemption.

Each step file binds its scenarios with `// @scenario` comments, and the same RHINO check validates them against the
corpus. One binding satisfies both the integration and the end-to-end level.

Run from the repository root:

```sh
pnpm run test:behaviour:coverage
pnpm run install:e2e
pnpm run test:integration
pnpm run test:e2e
```
