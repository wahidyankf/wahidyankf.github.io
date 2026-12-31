# wahidyankf-www: agent instructions

Instructions for coding agents and contributors. Use clear, simple English.

## Purpose

This repository is the personal website of Wahidyan Kresna Fridayoka, built as a static TanStack Start export and
deployed to <https://wahidyankf.com/>. [README.md](README.md) holds the commands, the gates, the specifications, and the
code map. The repository is public and MIT licensed.

## Build and Test Commands

- Set up each new clone or worktree with `pnpm install --frozen-lockfile` at its root, before any commit or push. It
  installs the dependencies and the Git hooks. mise pins Node.js and pnpm.
- `pnpm run test:quick` is the fast gate. `pnpm run dev` serves the site, and `pnpm run build` writes the static export.
- [README.md](README.md#check-your-changes) lists every other command. `scripts/gates/registry.ts` declares every check
  once, and hooks and workflows dispatch its entries by id.

## Safety

- Put nothing private in a file, a commit, a branch name, or pull-request text: no secret, private host name or address,
  personal path, or customer, employer, or tenant name that is not already published here.
- Never open a `.env*` file, a `*.local.yml` file, anything under a `secrets` or `credentials` folder, or a private key,
  and never print environment variables. `scripts/protected-paths.json` names the protected paths, and Git ignores them.
  No secret enters a tracked file. Rotate an exposed value first, then remove it from every reachable ref.
- Never connect to, query, inspect, or change a production database or data store, even read-only. Hand the human the
  query to run, with one line that says what it does and what to paste back. Release tooling the owner authorized,
  health probes, and local or test data are not covered.
- Never set or change Git identity or configuration.
- Each of these needs the owner's authorization for that one operation: skipping a hook or gate; a force or
  history-rewriting Git operation; deleting anything the task did not create; a push, merge, release, or deploy; writing
  in another repository; and access to another machine.

## Specifications and Testing

- The Gherkin scenarios in `specs/behaviours/` are the record of behaviour. A behaviour change starts there.
- Test first. See each new test fail before it passes. Never weaken, skip, or delete a failing test to reach green.
- Keep the coverage floors of [README.md](README.md#coverage). Never widen an exclusion to meet one.
- Fix a lint or type finding in the code. A disabled rule needs its reason, as the
  [JavaScript toolchain rules](docs/reference/javascript-toolchain.md) say.
- The compiler, lint, test, and coverage settings are those of `tsconfig.json`, `.oxlintrc.json`, and
  `vitest.config.ts`. Changing the strictness of `tsconfig.json` is the owner's decision.
- The site stays accessible: keep the accessibility scenarios and their checks passing.

## Dependencies

Pin every version exactly. Choose each one as the [Dependency Bump Policy](docs/reference/dependency-bump-policy.md)
says: a long-term-support line, else a 60-day soak, else a waiver that the owner approves first. Record a waiver in
`pnpm-workspace.yaml`.

## Documentation

- A behaviour change updates its documents in the same pull request. Every link must resolve.
- Draw each diagram as a Mermaid `flowchart TD` block with `accTitle` and `accDescr`. The as-built model is
  [specs/architecture.md](specs/architecture.md).
- Keep Markdown lines within 120 columns, and keep this file within 1000 words.
- Keep scratch files in the ignored `local-tmp/`.

## Local Context

When a task needs a project, vault, or machine outside this checkout, run `./rhino context list` first. Its values come
from the ignored `agent-context.local.yml`, shaped like
[agent-context.local.example.yml](agent-context.local.example.yml). Never commit that file, or copy a listed value into
published text. Send compute to another machine only with the owner's authorization, and only to a listed target.

## Delivery

- A push to `main` builds and deploys the site through `.github/workflows/static.yml`, so merging is deploying. Never
  deploy by hand.
- Nobody pushes to `main`. Work on a task branch in a worktree at `worktrees/<task>`, never a sibling directory, and
  open a pull request against `main`.
- Commit, push, and merge only when the owner asks. When the owner says propagate, propagasi, adopt, or adopsi to some
  projects, land it on `origin/main` where one exists, else on local `main` (uncommitted is fine), and clean up what you
  created.
- Use Conventional Commits. Never use `--no-verify`.
- Before every push and every merge, a leak review run from the maintainer's command-center repository must pass.

### Merge

- Every merge needs all of these: the `quality-gate` check green on the current head; the branch up to date with `main`
  and every review conversation resolved; and the leak review of that head passed.
- Only the code owner's account merges without the code owner's approval.
- An agent merges only a pull request that has been ready for review for at least 30 minutes. Only the owner waives
  this, for one named pull request.
- **Pipeline outage:** a run that is missing, cancelled, or failing because the CI service is down is not a pass. Check
  the service status, record what you saw, wait, and rerun. Never bypass the required check.
- Whoever merges removes what the delivery created, in the same session: worktree, branch, build output and cache, and
  `local-tmp/` scratch. Then prove they are gone.
