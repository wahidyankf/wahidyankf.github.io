// The one gate declaration of this repository (C1 of the test and gate contract). Hooks and workflows only
// dispatch entries by id through scripts/gate.ts; none of them copies a command. This file imports nothing, so the
// wiring check can load a planted copy of it.

export const SURFACES = ["pre-commit", "commit-msg", "pre-push", "pull-request", "main", "scheduled"] as const;
export type Surface = (typeof SURFACES)[number];

// The surfaces that run on the author's machine before anything leaves it (C6).
export const LOCAL_SURFACES = ["pre-commit", "commit-msg", "pre-push"] as const;
export type LocalSurface = (typeof LOCAL_SURFACES)[number];

export type EntryKind =
  | "staged-format"
  | "staged-guard"
  | "message-lint"
  | "leak-scan"
  | "check"
  | "test"
  | "build"
  | "e2e";
export type EntryScope = "project" | "changed-files" | "global";

export interface GateEntry {
  readonly id: string;
  readonly kind: EntryKind;
  readonly surfaces: readonly Surface[];
  readonly argv: readonly string[];
  readonly scope: EntryScope;
}

export interface Registry {
  readonly surfaces: readonly Surface[];
  // The entry kinds each local surface may hold (C6). Anything else on a local surface is a W07 finding.
  readonly allowedKinds: Readonly<Record<LocalSurface, readonly EntryKind[]>>;
  readonly entries: readonly GateEntry[];
}

export function entriesOn(registry: Registry, surface: string): GateEntry[] {
  return registry.entries.filter((entry) => {
    const surfaces: readonly string[] = entry.surfaces;
    return surfaces.includes(surface);
  });
}

export function isLocalSurface(surface: string): surface is LocalSurface {
  const names: readonly string[] = LOCAL_SURFACES;
  return names.includes(surface);
}

const entry = (
  id: string,
  kind: EntryKind,
  surfaces: readonly Surface[],
  argv: readonly string[],
  scope: EntryScope,
): GateEntry => ({ argv, id, kind, scope, surfaces });

const COMMITLINT = ["pnpm", "exec", "commitlint"];
const LEAK_SCAN = ["scripts/public-safety/check.sh"];
const pnpm = (script: string): string[] => ["pnpm", "run", script];
const bash = (script: string): string[] => ["bash", `scripts/${script}`];

export const registry: Registry = {
  allowedKinds: {
    "commit-msg": ["message-lint"],
    // The guard is the one check allowed beside formatting, which runs first: only the index can refuse a force-added
    // secret or machine-local file before it enters history.
    "pre-commit": ["staged-format", "staged-guard"],
    "pre-push": ["leak-scan"],
  },
  entries: [
    entry("format-staged", "staged-format", ["pre-commit"], ["pnpm", "exec", "lint-staged"], "changed-files"),
    entry(
      "commit-message",
      "message-lint",
      ["commit-msg"],
      [...COMMITLINT, "--edit", `\${MESSAGE_FILE}`],
      "changed-files",
    ),
    entry("typecheck", "check", ["pull-request"], pnpm("typecheck"), "project"),
    entry("lint", "check", ["pull-request"], pnpm("lint"), "project"),
    entry("verify-clean", "check", ["pull-request"], pnpm("format:check"), "project"),
    entry("test-unit", "test", ["pull-request"], pnpm("test:unit"), "project"),
    entry("test-bdd-unit", "test", ["pull-request"], pnpm("test:bdd"), "project"),
    entry("coverage-unit", "test", ["pull-request"], pnpm("test:coverage:unit"), "project"),
    entry("test-behaviour-coverage", "test", ["pull-request"], pnpm("test:behaviour:coverage"), "project"),
    entry("behaviour-rules", "check", ["pull-request"], pnpm("check:behaviour-rules"), "project"),
    entry("md-mermaid", "check", ["pull-request"], ["./rhino", "md", "mermaid", "validate"], "project"),
    entry("test-integration", "test", ["pull-request"], pnpm("test:integration"), "project"),
    entry("build", "build", ["pull-request"], pnpm("build"), "project"),
    entry("validate-static-routes", "check", ["pull-request"], pnpm("validate:static-routes"), "project"),
    entry("wiring", "check", ["pull-request"], pnpm("check:wiring"), "global"),
    entry(
      "staged-environment",
      "staged-guard",
      ["pre-commit", "pull-request"],
      ["bash", "scripts/check-tracked-paths.sh"],
      "global",
    ),
    entry("repo-config", "check", ["pull-request"], ["./rhino", "repo-config", "validate"], "global"),
    entry("word-budget", "check", ["pull-request"], ["./rhino", "governance", "word-budget", "validate"], "project"),
    entry("harness-adapters", "check", ["pull-request"], ["./rhino", "harness", "adapters", "validate"], "project"),
    entry("tracked-paths-tests", "test", ["pull-request"], bash("check-tracked-paths.test.sh"), "project"),
    entry("local-adapters-tests", "test", ["pull-request"], bash("generate-local-adapters.test.sh"), "project"),
    entry("pi-agent-policy-tests", "test", ["pull-request"], bash("pi-agent-policy.test.sh"), "project"),
    entry(
      "ci-node-npm-retirement-tests",
      "test",
      ["pull-request"],
      ["python3", "-I", "-B", "scripts/test-ci-node-npm.py"],
      "project",
    ),
    entry("remote-dispatch-refusal", "check", ["pull-request"], bash("check-remote-dispatch-refusal.sh"), "global"),
    entry("remote-dispatch-tests", "test", ["pull-request"], bash("check-remote-dispatch-refusal.test.sh"), "project"),
    entry(
      "commit-range-lint",
      "message-lint",
      ["pull-request"],
      [...COMMITLINT, "--from", `\${PUBLIC_SAFETY_BASE}`, "--to", `\${PUBLIC_SAFETY_HEAD}`],
      "changed-files",
    ),
    entry("leak-scan-range", "leak-scan", ["pre-push", "pull-request"], LEAK_SCAN, "changed-files"),
    entry("leak-scan-tree", "leak-scan", ["pull-request"], LEAK_SCAN, "project"),
    entry("leak-scan-messages", "leak-scan", ["pull-request"], LEAK_SCAN, "changed-files"),
    entry("test-e2e", "e2e", ["main", "scheduled"], pnpm("test:e2e"), "project"),
    entry("js-toolchain", "check", ["pull-request"], pnpm("js-toolchain"), "global"),
    entry("js-typecheck", "check", ["pull-request"], pnpm("js-typecheck"), "project"),
    entry("js-audit", "check", ["pull-request"], pnpm("js-audit"), "global"),
    entry("hermetic-clock", "check", ["pull-request"], pnpm("check:hermetic-clock"), "global"),
    entry(
      "js-toolchain-tests",
      "test",
      ["pull-request"],
      ["node", "--test", "scripts/check-js-toolchain.test.mjs"],
      "project",
    ),
  ],
  surfaces: SURFACES,
};
