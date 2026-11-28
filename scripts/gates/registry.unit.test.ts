import { describe, expect, it } from "vitest";
import { entriesOn, isLocalSurface, LOCAL_SURFACES, registry, SURFACES } from "./registry.ts";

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
      "commit-range-lint",
      "leak-scan-range",
      "leak-scan-tree",
      "leak-scan-messages",
    ]);
  });

  it("replays the formatter through format:check and the behaviour coverage through its own target", () => {
    const argvOf = (id: string) => registry.entries.find((entry) => entry.id === id)?.argv;
    expect(argvOf("verify-clean")).toEqual(["npm", "run", "format:check"]);
    expect(argvOf("test-behaviour-coverage")).toEqual(["npm", "run", "test:behaviour:coverage"]);
  });

  it("runs the behaviour rules through their own target", () => {
    const entry = registry.entries.find((candidate) => candidate.id === "behaviour-rules");
    expect(entry?.argv).toEqual(["npm", "run", "check:behaviour-rules"]);
  });

  it("recognises the local surfaces", () => {
    expect(isLocalSurface("pre-push")).toBe(true);
    expect(isLocalSurface("main")).toBe(false);
  });

  it("finds no entries on an undeclared surface", () => {
    expect(entriesOn(registry, "deploy")).toEqual([]);
  });
});
