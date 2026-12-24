# Agent Instructions

The personal website, built as a static TanStack Start export. [README.md](README.md) holds the commands, the gates, the
specifications, and the code map.

## Rules

- This repository is public. Put nothing private in a file, a commit, a branch name, or pull-request text.
- A push to `main` deploys the site, so merging is deploying. Never deploy by hand.
- Nobody pushes to `main`. Work on a task branch in a worktree at `worktrees/<task>`, never a sibling, and open a pull
  request against `main`. Remove both after the merge. Whoever merges immediately removes what that delivery created —
  worktree, branch, build output and cache, and `local-tmp/` scratch — in the same session, then proves they are gone.
  Waiting until a session ends violates this rule; no deterministic check gates it, because only the delivering actor
  can prove which artifacts the delivery created. When the owner says propagate, propagasi, adopt, or adopsi
  to {{some projects}}, land it on `origin/main` where one exists, else local `main` (uncommitted is fine), and clean up
  the delivery's artifacts, build cache, and worktrees.
- Commit, push, and merge only when the owner asks. Skip a hook or force a Git operation only with the owner's
  authorization for that one operation.
- The Gherkin scenarios in `specs/behaviours/` are the record of behaviour.
- Never open a `*.local.yml` file, an environment file, or a `secrets` or `credentials` folder, and never print
  environment variables.

Read [Standards and Precedence](repo-governance/repository/standards.md) before following an adopted document: where one
disagrees with this file or with a tracked configuration, this repository wins.

## Coding Agents

- Canonical agents live in [agents/](agents/README.md), and skills in [.agents/skills/](.agents/skills/README.md). Rules
  they cite live under [repo-governance/](repo-governance/README.md). Edit those sources, then run
  `./rhino harness adapters generate`. Never edit a generated route.
- Skill routes and `CLAUDE.md` are committed. Agent adapters are generated on each machine and ignored: see
  [Harness Adapters](repo-governance/development/agents/harness-adapters.md).
- One person's models go in the ignored `repo-config.local.yml`, shaped like
  [repo-config.local.example.yml](repo-config.local.example.yml): see
  [Local Configuration](repo-governance/conventions/structure/local-configuration.md).
- Git hooks, `pnpm install`, and harness session starts regenerate adapters. A `git pull --rebase` that replays local
  commits skips `post-merge`: see
  [Adapter Generation Hooks](repo-governance/development/agents/harness-adapters/004-adapter-generation-hooks.md).

## Local Context

When a task needs a project, vault, or machine outside this checkout, run `./rhino context list` first and follow
[Local Agent Context](repo-governance/conventions/structure/local-agent-context.md). Its values come from the ignored
`agent-context.local.yml`, shaped like [agent-context.local.example.yml](agent-context.local.example.yml). Never commit
that file or copy a listed value into published text.

## Remote Dispatch

Send compute to another machine only as [Remote Dispatch](repo-governance/development/workflow/remote-dispatch.md)
allows, and only with the owner's authorization: targets come from the context listing, and none listed means no
dispatch.

## Production Data Access

An agent never connects to, queries, inspects, or changes a production database or other production data store directly.
This covers direct connections and anything run through a client CLI, ORM, script, or MCP or database tool. It also
covers read-only queries.

For production, the only permitted agent output is the query or command text, plus one line saying what it does and what
result to paste back. A human reviews and runs it manually.

This rule limits only an agent's direct access to a production database or data store. It does not cover release or
deploy tooling the user has authorized (including its migration and convergence steps), health, readiness, and revision
probes, or local data such as a vault, local files, and local, test, and agent-created ephemeral databases.
