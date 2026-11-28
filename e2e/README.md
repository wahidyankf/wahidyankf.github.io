# wahidyankf-www Browser E2E

This `e2e/` suite executes the owner's canonical [behaviour corpus](../specs/behaviours/) against the static export
(`npm run build`, served locally via `npm run start`). It owns no separate features, unit layer, integration layer, or
numeric coverage threshold.

Scenarios tagged `@e2e-exempt` are excluded only after `./rhino behaviour coverage validate` accepts their structured
reason and alternative proof. Every other scenario must generate with exact Playwright bindings; missing steps fail
generation. Both higher-layer exemptions may annotate one scenario when each has its own valid justification; Unit has
no exemption.

Each step file binds its scenarios with `// @scenario` comments, and the same RHINO check validates them against the
corpus.

Run from the repository root:

```sh
npm run test:behaviour:coverage
npm run install:e2e
npm run test:e2e
```
