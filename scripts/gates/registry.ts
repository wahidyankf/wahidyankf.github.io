// The one gate declaration of this repository (C1 of the test and gate contract). Hooks and workflows only
// dispatch entries by id through scripts/gate.ts; none of them copies a command. This file imports nothing, so the
// wiring check can load a planted copy of it.

export const SURFACES = ["pre-commit", "commit-msg", "pre-push", "pull-request", "main", "scheduled"] as const;
export type Surface = (typeof SURFACES)[number];

// The surfaces that run on the author's machine before anything leaves it (C6).
export const LOCAL_SURFACES = ["pre-commit", "commit-msg", "pre-push"] as const;
export type LocalSurface = (typeof LOCAL_SURFACES)[number];

export type EntryKind = "staged-format" | "message-lint" | "leak-scan" | "check" | "test" | "build" | "e2e";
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
  return registry.entries.filter((entry) => (entry.surfaces as readonly string[]).includes(surface));
}

export function isLocalSurface(surface: string): surface is LocalSurface {
  return (LOCAL_SURFACES as readonly string[]).includes(surface);
}

const entry = (
  id: string,
  kind: EntryKind,
  surfaces: readonly Surface[],
  argv: readonly string[],
  scope: EntryScope,
): GateEntry => ({ id, kind, surfaces, argv, scope });

const COMMITLINT = ["npx", "--no", "--", "commitlint"];
const LEAK_SCAN = ["scripts/public-safety/check.sh"];
const npm = (script: string): string[] => ["npm", "run", script];

export const registry: Registry = {
  surfaces: SURFACES,
  allowedKinds: {
    "pre-commit": ["staged-format"],
    "commit-msg": ["message-lint"],
    "pre-push": ["leak-scan"],
  },
  entries: [
    entry("format-staged", "staged-format", ["pre-commit"], ["npx", "--no", "lint-staged"], "changed-files"),
    entry(
      "commit-message",
      "message-lint",
      ["commit-msg"],
      [...COMMITLINT, "--edit", `\${MESSAGE_FILE}`],
      "changed-files",
    ),
    entry("typecheck", "check", ["pull-request"], npm("typecheck"), "project"),
    entry("lint", "check", ["pull-request"], npm("lint"), "project"),
    entry("verify-clean", "check", ["pull-request"], npm("format:check"), "project"),
    entry("test-unit", "test", ["pull-request"], npm("test:unit"), "project"),
    entry("test-bdd-unit", "test", ["pull-request"], npm("test:bdd"), "project"),
    entry("coverage-unit", "test", ["pull-request"], npm("test:coverage:unit"), "project"),
    entry("test-behaviour-coverage", "test", ["pull-request"], npm("test:behaviour:coverage"), "project"),
    entry("behaviour-rules", "check", ["pull-request"], npm("check:behaviour-rules"), "project"),
    entry("md-mermaid", "check", ["pull-request"], ["./rhino", "md", "mermaid", "validate"], "project"),
    entry("test-integration", "test", ["pull-request"], npm("test:integration"), "project"),
    entry("build", "build", ["pull-request"], npm("build"), "project"),
    entry("validate-static-routes", "check", ["pull-request"], npm("validate:static-routes"), "project"),
    entry("wiring", "check", ["pull-request"], npm("check:wiring"), "global"),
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
    entry("test-e2e", "e2e", ["main", "scheduled"], npm("test:e2e"), "project"),
  ],
};
