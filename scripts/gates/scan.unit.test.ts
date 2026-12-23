import { describe, expect, it } from "vitest";
import { rawHookCommands, runnerCalls, workflowJobs, workflowSteps } from "./scan.ts";

// The position of the lint step in the workflow's step list.
const LINT_STEP_INDEX = 2;

describe("runnerCalls", () => {
  it("reads the surface and the entry of a runner call", () => {
    const text = "exec npx --no tsx scripts/gate.ts run --surface pull-request --entry lint\n";
    expect(runnerCalls(text)).toEqual([{ entry: "lint", surface: "pull-request" }]);
  });

  it("reads a call that names no entry", () => {
    expect(runnerCalls("exec npx --no tsx scripts/gate.ts run --surface pre-push")).toEqual([
      { entry: undefined, surface: "pre-push" },
    ]);
  });

  it("ignores runner calls that name no surface, and other commands", () => {
    const text = "npm run lint\nnpx --no tsx scripts/gate.ts run --entry lint\nnpx --no tsx scripts/gate.ts wiring\n";
    expect(runnerCalls(text)).toEqual([]);
  });

  it("accepts Windows line endings", () => {
    expect(runnerCalls("set -e\r\nnpx tsx scripts/gate.ts run --surface main\r\n")).toEqual([
      { entry: undefined, surface: "main" },
    ]);
  });
});

describe("rawHookCommands", () => {
  it("finds no raw command in a hook that only dispatches", () => {
    const hook = [
      "#!/usr/bin/env bash",
      "# A comment.",
      "set -euo pipefail",
      "",
      `PATH="\${PWD}/node_modules/.bin:\${PATH}"`,
      "export PATH",
      "",
      "exec npx --no tsx scripts/gate.ts run --surface pre-commit",
      "",
    ].join("\n");
    expect(rawHookCommands(hook)).toEqual([]);
  });

  it("returns each command line that is neither plumbing nor a runner call", () => {
    expect(rawHookCommands("set -e\n  npm run lint && npm run test  \nexport FOO=1\n")).toEqual([
      "npm run lint && npm run test",
      "export FOO=1",
    ]);
  });
});

describe("workflowSteps", () => {
  it("groups each step under its job and keeps the lines that belong to it", () => {
    const workflow = [
      "name: Gate",
      "on:",
      "  pull_request:",
      "jobs:",
      "  typecheck:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - name: Checkout",
      "        uses: actions/checkout@v4",
      "      - name: Typecheck",
      "        run: npm run typecheck",
      "        continue-on-error: false",
      "    timeout-minutes: 5",
      "  lint:",
      "    steps:",
      "      - name: Lint",
      "        run: |",
      "          npm run lint",
      "",
      "          echo done",
    ].join("\n");
    const steps = workflowSteps(workflow);
    expect(steps.map((step) => step.job)).toEqual(["typecheck", "typecheck", "lint"]);
    expect(steps.at(1)?.text).toBe(
      "      - name: Typecheck\n        run: npm run typecheck\n        continue-on-error: false",
    );
    const lintStep = steps.at(LINT_STEP_INDEX)?.text;
    expect(lintStep).toContain("npm run lint");
    expect(lintStep).toContain("echo done");
  });

  it("ignores comments, documents without jobs, and top-level keys", () => {
    expect(workflowSteps("# just a comment\non: push\n")).toEqual([]);
    expect(workflowSteps("jobs:\n# comment at column zero\n  a:\n    steps:\n      - run: x\n")).toEqual([
      { job: "a", text: "      - run: x" },
    ]);
  });
});

describe("workflowJobs", () => {
  it("skips comments, lines outside the jobs section, and lines before the first job", () => {
    const text = "name: ci\n  ignored: x\njobs:\n    stray: y\n# note\n  a:\n    needs: b\n  c:\n";
    expect(workflowJobs(text)).toEqual([
      { name: "a", needs: ["b"] },
      { name: "c", needs: [] },
    ]);
  });
});
