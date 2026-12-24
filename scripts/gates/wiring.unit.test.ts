import { describe, expect, it } from "vitest";
import { checkWiring } from "./wiring.ts";
import type { Finding, WiringInput } from "./wiring.ts";
import { SURFACES } from "./registry.ts";
import type { EntryKind, GateEntry, Registry, Surface } from "./registry.ts";

const entry = (
  id: string,
  kind: EntryKind,
  surfaces: readonly Surface[],
  argv: readonly string[] = ["npm", "run", id],
): GateEntry => ({
  argv,
  id,
  kind,
  scope: "project",
  surfaces,
});

const registry: Registry = {
  allowedKinds: { "commit-msg": ["message-lint"], "pre-commit": ["staged-format"], "pre-push": ["leak-scan"] },
  entries: [
    entry("format-staged", "staged-format", ["pre-commit"], ["npx", "--no", "lint-staged"]),
    entry(
      "commit-message",
      "message-lint",
      ["commit-msg"],
      ["npx", "--no", "--", "commitlint", "--edit", `\${MESSAGE_FILE}`],
    ),
    entry("leak-scan-range", "leak-scan", ["pre-push", "pull-request"], ["scripts/public-safety/check.sh"]),
    entry("typecheck", "check", ["pull-request"]),
  ],
  surfaces: SURFACES,
};

const dispatch = (surface: string): string =>
  `#!/usr/bin/env bash\nset -euo pipefail\n\nexec npx --no tsx scripts/gate.ts run --surface ${surface}\n`;
const hooks = {
  ".husky/commit-msg": dispatch("commit-msg"),
  ".husky/pre-commit": dispatch("pre-commit"),
  ".husky/pre-push": dispatch("pre-push"),
};
const runCall = (id: string, surface = "pull-request"): string =>
  `npx --no tsx scripts/gate.ts run --surface ${surface} --entry ${id}`;
const workflow = (jobs: Readonly<Record<string, readonly string[]>>): string => {
  const steps: string[] = [];
  for (const [name, runs] of Object.entries(jobs)) {
    steps.push(`  ${name}:`, "    steps:");
    for (const run of runs) {
      steps.push(`      - run: ${run}`);
    }
  }
  return `${["on: pull_request", "jobs:", ...steps].join("\n")}\n`;
};
const cleanWorkflows = {
  ".github/workflows/pr-quality-gate.yml": workflow({
    "leak-scan": [runCall("leak-scan-range")],
    typecheck: [runCall("typecheck")],
  }),
};
const clean: WiringInput = { hooks, registry, workflows: cleanWorkflows };

const aggregateWorkflow = (needs: readonly string[]): string =>
  [
    "on: pull_request",
    "jobs:",
    "  typecheck:",
    "    steps:",
    `      - run: ${runCall("typecheck")}`,
    "  md-mermaid:",
    "    steps:",
    `      - run: ${runCall("md-mermaid")}`,
    "  quality-gate:",
    ...needs,
    "    steps:",
    "      - run: echo ok",
    "",
  ].join("\n");

const finds = (findings: readonly Finding[], rule: string): Finding[] =>
  findings.filter((finding) => finding.rule === rule);

describe("checkWiring", () => {
  it("reports nothing when every surface is wired and every pull-request entry runs once", () => {
    expect(checkWiring(clean)).toEqual([]);
  });

  it("asks nothing of a surface that holds no entries", () => {
    const typecheckOnly = { ...registry, entries: [entry("typecheck", "check", ["pull-request"])] };
    const findings = checkWiring({
      hooks: {},
      registry: typecheckOnly,
      workflows: { "ci.yml": workflow({ typecheck: [runCall("typecheck")] }) },
    });
    expect(findings).toEqual([]);
  });

  it("reports a surface with entries that no hook or workflow step calls (W01)", () => {
    const findings = checkWiring({ hooks: {}, registry, workflows: {} });
    expect(findings).toContainEqual(expect.objectContaining({ rule: "W01", surface: "pull-request" }));
    expect(findings).toContainEqual(expect.objectContaining({ rule: "W01", surface: "pre-push" }));
  });

  it("reports a local surface with entries and no hook file named for it (W04)", () => {
    const withoutPrePush = {
      ".husky/commit-msg": hooks[".husky/commit-msg"],
      ".husky/pre-commit": hooks[".husky/pre-commit"],
    };
    const findings = checkWiring({ ...clean, hooks: withoutPrePush });
    expect(finds(findings, "W04")).toEqual([expect.objectContaining({ surface: "pre-push" })]);
  });

  it("reports a hook that calls a surface the registry does not declare (W02)", () => {
    const findings = checkWiring({ ...clean, hooks: { ...hooks, ".husky/pre-push": dispatch("deploy") } });
    expect(findings).toContainEqual(
      expect.objectContaining({ path: ".husky/pre-push", rule: "W02", surface: "deploy" }),
    );
  });

  it("reports a workflow step that calls a surface the registry does not declare (W02)", () => {
    const workflows = { "ci.yml": workflow({ deploy: [runCall("typecheck", "staging")] }) };
    const findings = checkWiring({ ...clean, workflows });
    expect(findings).toContainEqual(expect.objectContaining({ path: "ci.yml", rule: "W02", surface: "staging" }));
  });

  it.each([
    ["continue-on-error: true", ["        continue-on-error: true", `        run: ${runCall("typecheck")}`]],
    ["|| true", [`        run: ${runCall("typecheck")} || true`]],
    ["|| :", [`        run: ${runCall("typecheck")} || :`]],
    ["set +e", ["        run: |", "          set +e", `          ${runCall("typecheck")}`]],
  ])("reports a runner step that cannot fail, through %s (W05)", (_label, stepLines) => {
    const text = ["jobs:", "  typecheck:", "    steps:", "      - name: Typecheck", ...stepLines].join("\n");
    const findings = checkWiring({ ...clean, workflows: { "ci.yml": text } });
    expect(finds(findings, "W05")).toEqual([expect.objectContaining({ path: "ci.yml" })]);
  });

  it("reports a raw command in a local hook as outside the allowed list (W07)", () => {
    const findings = checkWiring({ ...clean, hooks: { ...hooks, ".husky/pre-commit": "set -e\nnpx lint-staged\n" } });
    expect(finds(findings, "W07")).toEqual([
      expect.objectContaining({ id: "npx lint-staged", path: ".husky/pre-commit", surface: "pre-commit" }),
    ]);
  });

  it("reports a registry entry outside its local surface's allowed list, naming the entry and the surface (W07)", () => {
    const withTest = { ...registry, entries: [...registry.entries, entry("test-unit", "test", ["pre-push"])] };
    const [found] = finds(checkWiring({ ...clean, registry: withTest }), "W07");
    expect(found).toEqual(expect.objectContaining({ id: "test-unit", surface: "pre-push" }));
    expect(found?.message).toContain("test-unit");
    expect(found?.message).toContain("pre-push");
  });

  it("reports a pull-request entry that no workflow job runs through --entry (W08)", () => {
    const findings = checkWiring({ ...clean, workflows: {} });
    expect(findings).toContainEqual(expect.objectContaining({ id: "typecheck", rule: "W08", surface: "pull-request" }));
    expect(finds(findings, "W08").at(0)?.message).toContain("is not run by any workflow job");
  });

  it("reports a pull-request entry that two workflow jobs both run (W08)", () => {
    const workflows = {
      "ci.yml": workflow({
        first: [runCall("typecheck")],
        "leak-scan": [runCall("leak-scan-range")],
        second: [runCall("typecheck")],
      }),
    };
    const [found] = finds(checkWiring({ ...clean, workflows }), "W08");
    expect(found).toEqual(expect.objectContaining({ id: "typecheck" }));
    expect(found?.message).toContain("run by 2 workflow jobs");
  });

  it("names a pull-request entry that runs as a raw command (W08)", () => {
    const workflows = {
      "ci.yml": workflow({ "leak-scan": [runCall("leak-scan-range")], typecheck: ["npm run typecheck"] }),
    };
    const [found] = finds(checkWiring({ ...clean, workflows }), "W08");
    expect(found?.message).toContain("raw command in ci.yml");
  });

  it("reports a job of the aggregate's workflow that the aggregate does not need (W09)", () => {
    const workflows = { "pr.yml": aggregateWorkflow(["    needs:", "      - typecheck"]) };
    expect(finds(checkWiring({ ...clean, workflows }), "W09")).toEqual([
      expect.objectContaining({ id: "md-mermaid", path: "pr.yml", surface: "pull-request" }),
    ]);
  });

  it.each([
    ["a block list", ["    needs:", "      - typecheck", "      - md-mermaid"]],
    ["an inline list", ["    needs: [typecheck, md-mermaid]"]],
  ])("accepts a needs list in %s that names every other job (W09)", (_label, needs) => {
    const workflows = { "pr.yml": aggregateWorkflow(needs) };
    expect(finds(checkWiring({ ...clean, workflows }), "W09")).toEqual([]);
  });

  it("reports every job the aggregate does not need when it has no needs at all (W09)", () => {
    const workflows = { "pr.yml": aggregateWorkflow([]) };
    expect(finds(checkWiring({ ...clean, workflows }), "W09").map((found) => found.id)).toEqual([
      "typecheck",
      "md-mermaid",
    ]);
  });

  it("asks nothing of a workflow that holds no aggregate job (W09)", () => {
    const workflows = {
      "ci.yml": workflow({ "md-mermaid": [runCall("md-mermaid")], typecheck: [runCall("typecheck")] }),
    };
    expect(finds(checkWiring({ ...clean, workflows }), "W09")).toEqual([]);
  });
});
