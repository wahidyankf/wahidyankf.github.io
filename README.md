# wahidyankf-www

The personal site of Wahidyan Kresna Fridayoka: a CV, a projects listing, and search across both. It is a small,
accessible TanStack Start application, and it holds the repository's single authoritative CV record in
`src/features/cv/core/data.ts`.

## Run it locally

```bash
# Start at http://localhost:3201
pnpm run dev

# Create a static production build in .output/public/
pnpm run build

# Serve the completed static build (default http://localhost:3000)
pnpm run start
```

The listener port comes from `WAHIDYANKF_WWW_PORT`, then the built-in default (`3201` for `dev`, `3000` for `start`). A
bare `PORT` never moves it.

## Check your changes

Run the target that matches your change. Each one runs from the repository root.

- `pnpm run test:quick`: the ordered fast gate, `typecheck`, `lint`, `test:unit`, `test:bdd`, then
  `test:behaviour:coverage` and `check:behaviour-rules`. It does not build or open a browser, and it stops short of
  `test:coverage`, which would pull in the integration layer and write PDFs to the real filesystem.
- `pnpm run test:unit`: the Vitest `unit` project, which is hermetic (jsdom and pure functions).
- `pnpm run test:bdd`: the `behaviour-unit` project, which runs the Gherkin bindings under `tests/bdd/`.
- `pnpm run test:coverage:unit`: the unit and behaviour projects together, with the 99% line floor.
- `pnpm run test:behaviour:coverage`: `./rhino behaviour coverage validate`, which checks bindings and exemptions.
- `pnpm run check:behaviour-rules`: checks each scenario's When and Then steps, each alternative proof's pnpm script and
  scenario, and the forbidden tags.
- `pnpm run test:coverage`: the unit coverage, the integration PDF coverage, and `test:bdd` in one run.
- `pnpm run test:integration`: the Vitest `integration` project, then the browser suite at the integration level against
  the locally served export. It needs Chromium, which `pnpm run install:e2e` installs.
- `pnpm run test:e2e`: the browser suite at the end-to-end level. It needs the same Chromium.
- `pnpm run lint`: oxlint with type-aware rules over the repository. Any finding or warning fails the run.
- `pnpm run format:check`: oxfmt in check mode. `pnpm run format` writes the fixes.
- `pnpm run check:wiring`: confirms that every hook and workflow dispatches registry entries by id and copies no
  command.

The static build check reads the prerendered output. `pnpm run build && pnpm run validate:static-routes` prerenders the
site and confirms that every public route is present with its content.

## Gates

`scripts/gates/registry.ts` declares every check once. Hooks and workflows dispatch an entry by id through
`scripts/gate.ts`, and none of them copies a command.

- **pre-commit** formats the staged files (`lint-staged` runs oxfmt on them), then refuses a secret, environment, or
  machine-local path in the Git index (`staged-environment`).
- **commit-msg** runs message lint only: `commitlint` checks the commit message.
- **pre-push** runs the deterministic leak scan only, over the pushed range.
- **pull-request** runs every other check as its own parallel job in `.github/workflows/pr-quality-gate.yml`. The
  aggregate `quality-gate` job passes only when every one of those jobs succeeds.
- **main** and the **scheduled** run, weekly on Monday, run the end-to-end suite (`test:e2e`) from
  `.github/workflows/e2e.yml`. A push to main also deploys the site through `static.yml`, which builds it without
  running the test suite.

Each row below is one entry in `scripts/gates/registry.ts`. The Command column shows the full argv the registry runs.
`${MESSAGE_FILE}`, `${PUBLIC_SAFETY_BASE}`, and `${PUBLIC_SAFETY_HEAD}` stand for values the caller supplies at run
time. Scope uses the registry's scope words: `project` for checks that cover the whole project, `changed-files` for
checks limited to the files a commit or push range changes, and `global` for checks that read the repository's own
declarations or the whole Git index, such as the wiring check, which reads the registry, the hook files, and the
workflow files.

The table header is a checked literal, see the gate inventory check, so the table is excluded from oxfmt alignment.

<!-- prettier-ignore -->
| Check | Surface | Scope | Command | Test layer |
| --- | --- | --- | --- | --- |
| format-staged | pre-commit | changed-files | `pnpm exec lint-staged` | static |
| commit-message | commit-msg | changed-files | `pnpm exec commitlint --edit ${MESSAGE_FILE}` | n/a |
| typecheck | pull-request | project | `pnpm run typecheck` | static |
| lint | pull-request | project | `pnpm run lint` | static |
| verify-clean | pull-request | project | `pnpm run format:check` | static |
| test-unit | pull-request | project | `pnpm run test:unit` | unit |
| test-bdd-unit | pull-request | project | `pnpm run test:bdd` | unit |
| coverage-unit | pull-request | project | `pnpm run test:coverage:unit` | unit |
| test-behaviour-coverage | pull-request | project | `pnpm run test:behaviour:coverage` | static |
| behaviour-rules | pull-request | project | `pnpm run check:behaviour-rules` | static |
| md-mermaid | pull-request | project | `./rhino md mermaid validate` | static |
| test-integration | pull-request | project | `pnpm run test:integration` | integration |
| build | pull-request | project | `pnpm run build` | n/a |
| validate-static-routes | pull-request | project | `pnpm run validate:static-routes` | static |
| wiring | pull-request | global | `pnpm run check:wiring` | static |
| staged-environment | pre-commit, pull-request | global | `bash scripts/check-tracked-paths.sh` | static |
| repo-config | pull-request | global | `./rhino repo-config validate` | static |
| word-budget | pull-request | project | `./rhino governance word-budget validate` | static |
| harness-adapters | pull-request | project | `./rhino harness adapters validate` | static |
| tracked-paths-tests | pull-request | project | `bash scripts/check-tracked-paths.test.sh` | integration |
| local-adapters-tests | pull-request | project | `bash scripts/generate-local-adapters.test.sh` | integration |
| pi-agent-policy-tests | pull-request | project | `bash scripts/pi-agent-policy.test.sh` | integration |
| ci-node-npm-retirement-tests | pull-request | project | `python3 -I -B scripts/test-ci-node-npm.py` | integration |
| remote-dispatch-refusal | pull-request | global | `bash scripts/check-remote-dispatch-refusal.sh` | static |
| remote-dispatch-tests | pull-request | project | `bash scripts/check-remote-dispatch-refusal.test.sh` | integration |
| commit-range-lint | pull-request | changed-files | `pnpm exec commitlint --from ${PUBLIC_SAFETY_BASE} --to ${PUBLIC_SAFETY_HEAD}` | n/a |
| leak-scan-range | pre-push, pull-request | changed-files | `scripts/public-safety/check.sh` | n/a |
| leak-scan-tree | pull-request | project | `scripts/public-safety/check.sh` | n/a |
| leak-scan-messages | pull-request | changed-files | `scripts/public-safety/check.sh` | n/a |
| test-e2e | main, scheduled | project | `pnpm run test:e2e` | e2e |
| js-toolchain | pull-request | global | `pnpm run js-toolchain` | static |
| js-typecheck | pull-request | project | `pnpm run js-typecheck` | static |
| js-audit | pull-request | global | `pnpm run js-audit` | static |
| hermetic-clock | pull-request | global | `pnpm run check:hermetic-clock` | static |
| js-toolchain-tests | pull-request | project | `node --test scripts/check-js-toolchain.test.mjs` | integration |

**Exempt layers** (not run under network denial):

- **Unit**: no exemption is needed. Unit tests are hermetic by rule: oxlint denies network, file, process, clock, and
  randomness access in them.
- **Integration**: runs a local browser against the locally served export, so it needs loopback networking.
- **End-to-end**: the same browser suite against the served export, run only on main and scheduled. It needs loopback
  networking too.

**Network denial**:

- Integration tests do not run under network denial. On the development host probed, `unshare -rn true` is refused with
  `write failed /proc/self/uid_map: Operation not permitted`, so a network-namespace run is infeasible there. This is an
  infeasible run, not a skipped one. The probe ran on one development host; the other hosts were not probed.

## Coding agents

[AGENTS.md](AGENTS.md) holds the instructions every coding harness reads. The agents are in [agents/](agents/README.md),
their skills in [.agents/skills/](.agents/skills/README.md), and the rules they cite under
[repo-governance/](repo-governance/README.md).

Agent adapters are not committed. `pnpm install --frozen-lockfile`, the `post-merge` and `post-checkout` Git hooks, and
harness session starts generate them with `./rhino harness adapters generate --local`; run that command by hand when one
is missing. A new worktree gets them from its first `pnpm install --frozen-lockfile`. See
[Adapter Generation Hooks](repo-governance/development/agents/harness-adapters/004-adapter-generation-hooks.md).

To choose your own models, copy [repo-config.local.example.yml](repo-config.local.example.yml) to
`repo-config.local.yml`. To tell agents where things are on your machine, copy
[agent-context.local.example.yml](agent-context.local.example.yml) to `agent-context.local.yml` and check it with
`./rhino context list`. Git ignores both copies. Never commit them.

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

## Scenario exemptions

A browser is not an exemption reason. A local browser needs no real secret, so browser scenarios run at the integration
level and carry no `@integration-exempt` tag. A real secret is the only reason an `@integration-exempt` tag needs.

Scenarios whose concern cannot be observed at the browser boundary carry a scenario-level `@e2e-exempt` tag and an
immediately preceding structured comment naming their alternative proof. Both tags may annotate one scenario when each
omitted boundary is independently justified and Unit supplies substantive proof.

No skip baseline exists. `pnpm run test:behaviour:coverage` rejects malformed and stale exemptions and bindings that
name no scenario. `pnpm run test:e2e` fails on an unconditional Playwright skip or focus marker, and Playwright
generation rejects undefined or unused bindings.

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
