import { describe, expect, it } from "vitest";
import { main, parseCommand } from "./cli.ts";
import type { Ports } from "./cli.ts";
import { SURFACES } from "./registry.ts";
import type { EntryKind, GateEntry, Registry, Surface } from "./registry.ts";

// Vitest's asymmetric matchers are typed any. Holding them as unknown keeps the assertions typed.
const containing = (text: string): unknown => expect.stringContaining(text);
const matching = (value: Readonly<Record<string, unknown>>): unknown => expect.objectContaining(value);
const SHA_LENGTH = 40;
const USAGE_EXIT = 2;
const PRE_COMMIT_ENTRY_COUNT = 5;

const SHA_A = "a".repeat(SHA_LENGTH);
const SHA_B = "b".repeat(SHA_LENGTH);
const ZERO = "0".repeat(SHA_LENGTH);

const entry = (id: string, kind: EntryKind, surfaces: readonly Surface[], argv: readonly string[]): GateEntry => ({
  argv,
  id,
  kind,
  scope: "project",
  surfaces,
});

const registry: Registry = {
  allowedKinds: { "commit-msg": ["message-lint"], "pre-commit": ["staged-format"], "pre-push": ["leak-scan"] },
  entries: [
    entry("format-staged", "staged-format", ["pre-commit"], ["lint-staged"]),
    entry("commit-message", "message-lint", ["commit-msg"], ["commitlint", "--edit", `\${MESSAGE_FILE}`]),
    entry("leak-scan-range", "leak-scan", ["pre-push", "pull-request"], ["check.sh"]),
    entry(
      "commit-range-lint",
      "message-lint",
      ["pull-request"],
      ["commitlint", "--from", `\${PUBLIC_SAFETY_BASE}`, "--to", `\${PUBLIC_SAFETY_HEAD}`],
    ),
    entry("typecheck", "check", ["pull-request"], ["npm", "run", "typecheck"]),
  ],
  surfaces: SURFACES,
};

const dispatch = (surface: string): string =>
  `#!/usr/bin/env bash\nset -euo pipefail\nexec npx --no tsx scripts/gate.ts run --surface ${surface}\n`;
const runCall = (id: string): string => `npx --no tsx scripts/gate.ts run --surface pull-request --entry ${id}`;
const workflow = (jobs: Readonly<Record<string, readonly string[]>>): string => {
  const steps: string[] = [];
  for (const [name, runs] of Object.entries(jobs)) {
    steps.push(`  ${name}:`, "    steps:");
    for (const run of runs) {
      steps.push(`      - run: ${run}`);
    }
  }
  return `${["jobs:", ...steps].join("\n")}\n`;
};
const cleanFiles = {
  ".github/workflows/pr-quality-gate.yml": workflow({
    leak: [runCall("leak-scan-range")],
    range: [runCall("commit-range-lint")],
    types: [runCall("typecheck")],
  }),
  ".husky/commit-msg": dispatch("commit-msg"),
  ".husky/pre-commit": dispatch("pre-commit"),
  ".husky/pre-push": dispatch("pre-push"),
};

interface Spawned {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
}

interface Options {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly stdin?: string;
  readonly files?: Readonly<Record<string, string>>;
  readonly exitCode?: number;
  readonly fallback?: string;
}

interface Harness {
  readonly ports: Ports;
  readonly out: string[];
  readonly err: string[];
  readonly spawned: Spawned[];
  readonly registryFiles: (string | undefined)[];
}

function harness(options: Readonly<Options> = {}): Harness {
  const out: string[] = [];
  const err: string[] = [];
  const spawned: Spawned[] = [];
  const registryFiles: (string | undefined)[] = [];
  const files = options.files ?? {};
  const ports: Ports = {
    env: options.env ?? {},
    err: (line) => {
      err.push(line);
    },
    listFiles: async (dir) =>
      Object.keys(files)
        .filter((path) => path.startsWith(`${dir}/`))
        .map((path) => path.slice(dir.length + 1))
        .filter((name) => !name.includes("/")),
    loadRegistry: async (file) => {
      registryFiles.push(file);
      return registry;
    },
    out: (line) => {
      out.push(line);
    },
    readStdin: async () => options.stdin ?? "",
    readText: async (path) => {
      const text = new Map(Object.entries(files)).get(path);
      if (text === undefined) {
        throw new Error(`no such file ${path}`);
      }
      return text;
    },
    resolveCommit: async () => options.fallback,
    spawn: async (argv, env) => {
      spawned.push({ argv, env });
      return options.exitCode ?? 0;
    },
  };
  return { err, out, ports, registryFiles, spawned };
}

describe("parseCommand", () => {
  it("reads a run with its surface, entry, and message file", () => {
    expect(parseCommand(["run", "--surface", "pre-push", "--entry", "leak-scan-range"])).toEqual({
      ok: true,
      value: { entry: "leak-scan-range", kind: "run", messageFile: undefined, surface: "pre-push" },
    });
  });

  it("reads a wiring check with the default directories", () => {
    expect(parseCommand(["wiring"])).toEqual({
      ok: true,
      value: { hooksDir: ".husky", kind: "wiring", registryFile: undefined, workflowsDir: ".github/workflows" },
    });
  });

  it("reads a wiring check with every option named", () => {
    const args = ["wiring", "--registry-file", "r.ts", "--hooks-dir", "h", "--workflows-dir", "w"];
    expect(parseCommand(args)).toEqual({
      ok: true,
      value: { hooksDir: "h", kind: "wiring", registryFile: "r.ts", workflowsDir: "w" },
    });
  });

  it("reads list", () => {
    expect(parseCommand(["list"])).toEqual({ ok: true, value: { kind: "list" } });
  });

  it("refuses a missing or unknown command with the usage", () => {
    expect(parseCommand([])).toEqual({ error: containing("usage"), ok: false });
    expect(parseCommand(["deploy"])).toEqual({ error: containing("usage"), ok: false });
  });

  it("refuses an option the command does not take", () => {
    expect(parseCommand(["list", "--entry", "x"])).toEqual({ error: "unknown option --entry", ok: false });
  });

  it("refuses an option with no value", () => {
    expect(parseCommand(["run", "--surface"])).toEqual({ error: "--surface needs a value", ok: false });
  });

  it("refuses run without a surface", () => {
    expect(parseCommand(["run", "--entry", "x"])).toEqual({ error: "run needs --surface", ok: false });
  });
});

describe("main run", () => {
  it("runs the entries of a surface with the surface in the environment", async () => {
    const h = harness({ env: { PATH: "/usr/bin" } });
    await expect(main(["run", "--surface", "pre-commit"], h.ports)).resolves.toBe(0);
    expect(h.spawned).toEqual([
      { argv: ["lint-staged"], env: matching({ PATH: "/usr/bin", RHINO_GATE_SURFACE: "pre-commit" }) },
    ]);
  });

  it("runs one named entry", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "pull-request", "--entry", "typecheck"], h.ports)).resolves.toBe(0);
    expect(h.spawned.map((s) => s.argv)).toEqual([["npm", "run", "typecheck"]]);
  });

  it("expands the declared range into the argv of the range entry", async () => {
    const h = harness({ env: { PUBLIC_SAFETY_BASE: SHA_A, PUBLIC_SAFETY_HEAD: SHA_B } });
    await expect(main(["run", "--surface", "pull-request", "--entry", "commit-range-lint"], h.ports)).resolves.toBe(0);
    expect(h.spawned.at(0)?.argv).toEqual(["commitlint", "--from", SHA_A, "--to", SHA_B]);
  });

  it("refuses an entry whose argv names an unset variable", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "pull-request", "--entry", "commit-range-lint"], h.ports)).resolves.toBe(
      USAGE_EXIT,
    );
    expect(h.err).toEqual(["gate: commit-range-lint: PUBLIC_SAFETY_BASE, PUBLIC_SAFETY_HEAD not set"]);
    expect(h.spawned).toEqual([]);
  });

  it("passes the message file to the commit-msg entry", async () => {
    const h = harness();
    const args = ["run", "--surface", "commit-msg", "--message-file", ".git/COMMIT_EDITMSG"];
    await expect(main(args, h.ports)).resolves.toBe(0);
    expect(h.spawned.at(0)?.argv).toEqual(["commitlint", "--edit", ".git/COMMIT_EDITMSG"]);
  });

  it("refuses commit-msg without a message file", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "commit-msg"], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err).toEqual(["gate: commit-message: MESSAGE_FILE not set"]);
  });

  it("says a surface with no entries has nothing to run", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "scheduled"], h.ports)).resolves.toBe(0);
    expect(h.out).toEqual(["gate: no entries on scheduled"]);
    expect(h.spawned).toEqual([]);
  });

  it("refuses an undeclared surface", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "deploy"], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err).toEqual(['gate: "deploy" is not a declared surface']);
  });

  it("refuses an entry the surface does not hold", async () => {
    const h = harness();
    await expect(main(["run", "--surface", "pre-commit", "--entry", "typecheck"], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err).toEqual(['gate: entry "typecheck" is not declared on pre-commit']);
  });

  it("stops at the first entry that fails and returns its exit code", async () => {
    const h = harness({ exitCode: 1 });
    await expect(main(["run", "--surface", "pull-request"], h.ports)).resolves.toBe(1);
    expect(h.spawned).toHaveLength(1);
  });
});

describe("main run on pre-push", () => {
  const stdin = `refs/heads/main ${SHA_B} refs/heads/main ${SHA_A}\n`;

  it("screens the pushed range with the leaf, through the declared range", async () => {
    const h = harness({ stdin });
    await expect(main(["run", "--surface", "pre-push"], h.ports)).resolves.toBe(0);
    expect(h.spawned).toEqual([
      {
        argv: ["check.sh"],
        env: matching({
          PUBLIC_SAFETY_BASE: SHA_A,
          PUBLIC_SAFETY_HEAD: SHA_B,
          RHINO_GATE_SURFACE: "pre-push",
        }),
      },
    ]);
  });

  it("uses the fallback base for a new ref", async () => {
    const h = harness({ fallback: SHA_A, stdin: `refs/heads/new ${SHA_B} refs/heads/new ${ZERO}\n` });
    await expect(main(["run", "--surface", "pre-push"], h.ports)).resolves.toBe(0);
    expect(h.spawned.at(0)?.env.PUBLIC_SAFETY_BASE).toBe(SHA_A);
  });

  it("refuses a new ref when the fallback base does not resolve", async () => {
    const h = harness({ stdin: `refs/heads/new ${SHA_B} refs/heads/new ${ZERO}\n` });
    await expect(main(["run", "--surface", "pre-push"], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err[0]).toContain("refs/remotes/origin/main");
    expect(h.spawned).toEqual([]);
  });

  it("says nothing was pushed when standard input holds no commits", async () => {
    const h = harness({ stdin: "" });
    await expect(main(["run", "--surface", "pre-push"], h.ports)).resolves.toBe(0);
    expect(h.out).toEqual(["gate: no commits to scan"]);
    expect(h.spawned).toEqual([]);
  });

  it("refuses malformed ref-update input", async () => {
    const h = harness({ stdin: "garbage\n" });
    await expect(main(["run", "--surface", "pre-push"], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err[0]).toContain("malformed");
  });
});

describe("main wiring, list, and usage", () => {
  it("reports clean wiring with exit 0 and the default registry", async () => {
    const h = harness({ files: cleanFiles });
    await expect(main(["wiring"], h.ports)).resolves.toBe(0);
    expect(h.out).toEqual(["wiring: clean"]);
    expect(h.registryFiles).toEqual([undefined]);
  });

  it("prints each finding with exit 1, and a dash for a finding with no path", async () => {
    const h = harness({ files: { ".husky/pre-commit": "npx lint-staged\n" } });
    await expect(main(["wiring"], h.ports)).resolves.toBe(1);
    expect(h.out.some((line) => line.startsWith("W07 .husky/pre-commit: "))).toBe(true);
    expect(h.out.some((line) => line.startsWith("W01 -: "))).toBe(true);
  });

  it("passes the named registry file to the wiring check", async () => {
    const h = harness({ files: cleanFiles });
    await main(["wiring", "--registry-file", "planted.ts"], h.ports);
    expect(h.registryFiles).toEqual(["planted.ts"]);
  });

  it("lists each entry on one line", async () => {
    const h = harness();
    await expect(main(["list"], h.ports)).resolves.toBe(0);
    expect(h.out[0]).toBe("format-staged\tstaged-format\tproject\tpre-commit");
    expect(h.out).toHaveLength(PRE_COMMIT_ENTRY_COUNT);
  });

  it("refuses a missing command with exit 2 and the usage", async () => {
    const h = harness();
    await expect(main([], h.ports)).resolves.toBe(USAGE_EXIT);
    expect(h.err[0]).toContain("usage");
  });
});
