import { describe, expect, it } from "vitest";
import { entriesOn, isLocalSurface, LOCAL_SURFACES, registry, SURFACES } from "./registry.ts";

// The argument list of the named entry, or undefined when no entry has that id.
const argvOf = (id: string): readonly string[] | undefined => registry.entries.find((entry) => entry.id === id)?.argv;

describe("registry", () => {
  it("gives every entry its own id", () => {
    const ids = registry.entries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names only declared surfaces", () => {
    for (const entry of registry.entries) {
      for (const surface of entry.surfaces) {
        expect(SURFACES).toContain(surface);
      }
    }
  });

  it("holds every local surface's entries inside that surface's allowed kinds", () => {
    for (const surface of LOCAL_SURFACES) {
      for (const entry of entriesOn(registry, surface)) {
        expect(registry.allowedKinds[surface]).toContain(entry.kind);
      }
    }
  });

  it("runs the end-to-end suite on main and scheduled only", () => {
    expect(entriesOn(registry, "main").map((entry) => entry.id)).toEqual(["test-e2e"]);
    expect(entriesOn(registry, "scheduled").map((entry) => entry.id)).toEqual(["test-e2e"]);
    expect(entriesOn(registry, "pull-request").map((entry) => entry.id)).not.toContain("test-e2e");
  });

  it("holds one pull-request entry per check, in the standard target order", () => {
    expect(entriesOn(registry, "pull-request").map((entry) => entry.id)).toEqual([
      "typecheck",
      "lint",
      "verify-clean",
      "test-unit",
      "test-bdd-unit",
      "coverage-unit",
      "test-behaviour-coverage",
      "behaviour-rules",
      "md-mermaid",
      "test-integration",
      "build",
      "validate-static-routes",
      "wiring",
      "staged-environment",
      "repo-config",
      "word-budget",
      "harness-adapters",
      "tracked-paths-tests",
      "local-adapters-tests",
      "pi-agent-policy-tests",
      "ci-node-npm-retirement-tests",
      "remote-dispatch-refusal",
      "remote-dispatch-tests",
      "commit-range-lint",
      "leak-scan-range",
      "leak-scan-tree",
      "leak-scan-messages",
      "js-toolchain",
      "js-typecheck",
      "js-audit",
      "hermetic-clock",
      "js-toolchain-tests",
    ]);
  });

  it("replays the formatter through format:check and the behaviour coverage through its own target", () => {
    expect(argvOf("verify-clean")).toEqual(["pnpm", "run", "format:check"]);
    expect(argvOf("test-behaviour-coverage")).toEqual(["pnpm", "run", "test:behaviour:coverage"]);
  });

  it("runs the behaviour rules through their own target", () => {
    const entry = registry.entries.find((candidate) => candidate.id === "behaviour-rules");
    expect(entry?.argv).toEqual(["pnpm", "run", "check:behaviour-rules"]);
  });

  it("guards the index after formatting, before a commit and again on the pull request", () => {
    expect(entriesOn(registry, "pre-commit").map((entry) => entry.id)).toEqual(["format-staged", "staged-environment"]);
    const guard = registry.entries.find((entry) => entry.id === "staged-environment");
    expect(guard?.kind).toBe("staged-guard");
    expect(guard?.argv).toEqual(["bash", "scripts/check-tracked-paths.sh"]);
    expect(registry.allowedKinds["pre-commit"]).toEqual(["staged-format", "staged-guard"]);
  });

  it("runs each agent-surface check on the pull request only", () => {
    const argv: Record<string, readonly string[]> = {
      "harness-adapters": ["./rhino", "harness", "adapters", "validate"],
      "local-adapters-tests": ["bash", "scripts/generate-local-adapters.test.sh"],
      "pi-agent-policy-tests": ["bash", "scripts/pi-agent-policy.test.sh"],
      "remote-dispatch-refusal": ["bash", "scripts/check-remote-dispatch-refusal.sh"],
      "remote-dispatch-tests": ["bash", "scripts/check-remote-dispatch-refusal.test.sh"],
      "repo-config": ["./rhino", "repo-config", "validate"],
      "tracked-paths-tests": ["bash", "scripts/check-tracked-paths.test.sh"],
      "word-budget": ["./rhino", "governance", "word-budget", "validate"],
    };
    for (const [id, command] of Object.entries(argv)) {
      const found = registry.entries.find((entry) => entry.id === id);
      expect(found?.surfaces).toEqual(["pull-request"]);
      expect(found?.argv).toEqual(command);
    }
  });

  it("recognises the local surfaces", () => {
    expect(isLocalSurface("pre-push")).toBe(true);
    expect(isLocalSurface("main")).toBe(false);
  });

  it("finds no entries on an undeclared surface", () => {
    expect(entriesOn(registry, "deploy")).toEqual([]);
  });
});
