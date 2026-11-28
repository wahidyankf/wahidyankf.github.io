# wahidyankf-www

The personal site of Wahidyan Kresna Fridayoka: a CV, a projects listing, and search across both. It is a small,
accessible TanStack Start application, and it holds the repository's single authoritative CV record in
`src/features/cv/core/data.ts`.

## Run it locally

```bash
# Start at http://localhost:3201
npm run dev

# Create a static production build in .output/public/
npm run build

# Serve the completed static build (default http://localhost:3000)
npm run start
```

The listener port comes from `WAHIDYANKF_WWW_PORT`, then the built-in default (`3201` for `dev`, `3000` for `start`). A
bare `PORT` never moves it.

## Check your changes

```bash
npm run test:quick
npm run test:coverage
npm run test:integration
npm run build && npm run validate:static-routes
```

`test:integration` runs the Vitest integration project, then the browser suite at the integration level against the
locally served export. It needs Chromium, which `npm run install:e2e` installs.

`test:quick` is the ordered gate: `typecheck`, `lint`, `test:unit`, `test:bdd`, then `test:behaviour:coverage`. It no
longer builds; the build and `validate:static-routes` run as their own pull-request gates. It deliberately stops short
of `test:coverage`, which would pull the integration layer in behind it and write PDFs to the real filesystem on every
push.

## Specifications

The canonical Gherkin corpus is [specs/behaviours/](specs/behaviours/README.md), and the as-built C4 model is
[specs/architecture.md](specs/architecture.md).

The one corpus runs at three levels, and a scenario reaches the levels that match what it touches:

- **Unit** (jsdom and pure functions), `tests/bdd/` plus the CV export adapter: every scenario, with injected filesystem
  and environment seams for local-boundary concerns.
- **Integration** (local file system and processes, plus the Playwright run against the locally served export):
  `tests/integration/` and the shared env and port adapters for local-boundary scenarios under `node`, and
  `e2e/tests/steps/` for browser scenarios.
- **End-to-end**: the same Playwright suite from `e2e/tests/steps/`, run on the scheduled and main workflows.

The shared env, port, and CV adapters execute once per Unit and Integration project with a boundary-specific driver.
`./rhino behaviour coverage validate` requires a unit binding and an integration binding or a valid
`@integration-exempt` for every scenario, plus an end-to-end binding or a valid `@e2e-exempt`. It rejects a stale
exemption, one that sits beside a binding at the same level.

## Browser exemptions

A browser is not an exemption reason. A local browser needs no real secret, so browser scenarios run at the integration
level and carry no `@integration-exempt` tag. A real secret is the only reason an `@integration-exempt` tag needs.

Scenarios whose concern cannot be observed at the browser boundary carry a scenario-level `@e2e-exempt` tag and an
immediately preceding structured comment naming their alternative proof. Both tags may annotate one scenario when each
omitted boundary is independently justified and Unit supplies substantive proof.

```bash
npm run install:e2e
npm run test:integration
npm run test:e2e
```

No skip baseline exists. `npm run test:behaviour:coverage` rejects malformed and stale exemptions and bindings that name
no scenario. `npm run test:e2e` fails on an unconditional Playwright skip or focus marker, and Playwright generation
rejects undefined or unused bindings.

## Coverage

`test:coverage:unit` and `test:coverage:integration` each enforce a 99% floor. The unit floor applies to lines and
statements. Functions and branches carry no floor, because the contract sets none for them.

`test:coverage:unit` counts `src/**` and `scripts/**/*.{ts,mjs}` as its denominator, set explicitly in
`vitest.config.ts`: without it only files some test imports would appear at all, and an untested module would vanish
from the measurement rather than count against it. Two exclusions remain, each in a contract category: `src/test/**`
(non-production test support: setup files and doubles) and `**/*.css` (declarative configuration: stylesheets hold no
executable statements, so the instrument cannot measure them). The generated `src/routeTree.gen.ts` is measured, not
excluded.

Each script under `scripts/` that runs directly ends in a guard that starts it only when it is the entry point, so a
test can import it. The logic sits behind injected primitives, which the unit tests drive with fakes; the guard's single
invoking statement is the only code no unit test executes.

`test:coverage:integration` replaces that include with `--coverage.include='src/features/cv/**/pdf.ts'`, so it counts
only `src/features/cv/core/pdf.ts` and `src/features/cv/shell/pdf.ts`, the modules that touch the filesystem. Every
other `src/**` module is left out of that run: no integration test reaches it, and the unit run measures it against its
own floor. The flag rides on the script because Vitest 4 lets no project config set `coverage`.

`test:coverage:unit` runs the `behaviour-unit` project alongside `unit`, because `src/features/env/core/tier-env.ts` is
exercised only through its Gherkin binding and would otherwise report zero against a whole-`src/**` denominator.

## Code map

Routes in `src/routes/` stay thin. The work lives in `src/features/`, where each feature separates pure data and
decisions in `core/` from React and browser behaviour in `shell/`. Three modules that arrived as separate published
libraries — a design system, its tokens, and an environment loader — are inlined here under `features/ui/`,
`features/app-shell/`, and `features/env/`, because this repository publishes no libraries.

## Delivery boundary

Production delivery is automated: pushing to `main` builds the static prerender and deploys `./.output/public` to GitHub
Pages via `.github/workflows/static.yml`. Do not deploy by hand.

## Contributing

External contributions are currently closed. Forks remain welcome under the MIT license.
