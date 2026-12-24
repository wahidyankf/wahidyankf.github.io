---
description: >-
  Records which ose-rules artifacts this repository adopted and at which commit, what they authorize here, and which of
  this repository's rules override them.
when_to_use: >-
  Use before following an adopted document, when adopting from the catalog, or when asking where an agent, skill, or
  rule came from.
---

# Standards and Precedence

## What Was Adopted

The agents in [agents/](../../agents/README.md), the skills in [.agents/skills/](../../.agents/skills/README.md), the
rules they cite, and the machine-local customization rules were adopted by explicit copy from ose-rules at commit
`3fc68b4`. A copied rule links to the catalog at that commit for a document this repository did not adopt. No plan
system was adopted.

## Authorization

No adopted document grants a standing permission. Each of these needs the owner's authorization for that one operation:
skipping a hook or gate; a force or history-rewriting Git operation; deleting anything the task did not create; a push,
merge, release, or deploy; writing in another repository; and access to another machine. Listing a machine in the local
agent context only makes it a possible target of [Remote Dispatch](../development/workflow/remote-dispatch.md).
Production data stores stay closed to agents, as [AGENTS.md](../../AGENTS.md) states.

## Delivery

A push to `main` builds and deploys the site through [static.yml](../../.github/workflows/static.yml). No agent has a
deploy target here, so the releaser agent's Deploy mode refuses, and its other modes still need the owner's request.

## Precedence

Where an adopted document disagrees with [AGENTS.md](../../AGENTS.md), [README.md](../../README.md), a tracked
configuration, the gate registry, or a document in this directory, this repository wins. In particular:

- The compiler, lint, test, and coverage settings are those of `tsconfig.json`, `.oxlintrc.json`, and
  `vitest.config.ts`. `tsconfig.json` does not enable every option that
  [TypeScript Standards](../development/quality/stacks/typescript-standards.md) lists; changing that is the owner's
  decision.
- The stacks in use are TypeScript and React.
- A new checkout or worktree is set up with `pnpm install --frozen-lockfile` at its root.
- Scratch files belong in the ignored `local-tmp/`.
- This repository tracks no environment template and pins no compute guard.
- A procedure that needs a plan, an agent, or a tool this repository did not adopt is not available here; say so instead
  of improvising it.
