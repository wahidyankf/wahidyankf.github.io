---
description: >-
  One JavaScript and TypeScript toolchain for every project: pnpm for packages, mise for the Node.js version, strict
  oxlint for linting, and oxfmt for formatting, with the tools that remain.
when_to_use: >-
  Use when setting up or reviewing a Node.js project's package manager, Node.js version, lint, or format, or when a
  rule, gate, or document names one of these tools.
---

# JavaScript Toolchain Convention

Every JavaScript and TypeScript project in this repository uses the same four tools. Other tools run only where these
four cannot check, per Remaining Tools in module 003.

| Concern         | Standard | Retired                   |
| --------------- | -------- | ------------------------- |
| Package manager | pnpm     | npm, Yarn                 |
| Node.js version | mise     | Volta, nvm, fnm, `.nvmrc` |
| Linting         | oxlint   | ESLint, Biome             |
| Formatting      | oxfmt    | Prettier, Biome           |

Volta is retired because it is unmaintained. Each rule states its reason, what shows it followed, and what shows it
violated. Exact pins live where the repository pins tools.

## Modules

Read every ordered module below. Together they hold the complete rules.

1. [Package Manager and Node.js](javascript-toolchain/001-package-manager-and-node.md): rules 1 to 6.
2. [Linting and Formatting](javascript-toolchain/002-linting-and-formatting.md): rules 7 to 10 and 13.
3. [Remaining Tools, Docker, and Teaching](javascript-toolchain/003-remaining-tools-docker-and-teaching.md): rules 11,
   12, 14, and 15.
4. [Enforcement](javascript-toolchain/004-enforcement.md): the disposition of every rule.

## Principles

This convention implements Reproducibility through pinned tools and frozen installs, and [Fail Closed][fail-closed] by
failing the job when required verification fails.

## Related

- [Stack Packs][stack-packs]
- [Dependency Bump Stability Policy](dependency-bump-policy.md)
- [TypeScript Standards][typescript-standards]

[fail-closed]:
  https://github.com/wahidyankf/ose-rules/blob/3fc68b4ccc2b0a4920e5a3b0ea8c794ad9d80b7f/repo-governance/principles/fail-closed.md
[stack-packs]:
  https://github.com/wahidyankf/ose-rules/blob/3fc68b4ccc2b0a4920e5a3b0ea8c794ad9d80b7f/repo-governance/conventions/structure/stack-packs.md
[typescript-standards]:
  https://github.com/wahidyankf/ose-rules/blob/3fc68b4ccc2b0a4920e5a3b0ea8c794ad9d80b7f/repo-governance/development/quality/stacks/typescript-standards.md
