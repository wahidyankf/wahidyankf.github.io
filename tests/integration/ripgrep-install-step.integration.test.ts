import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { load } from "js-yaml";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { present } from "@/test/narrow";

const JOB = "protected-paths-ignore-tests";
const STEP = "Install ripgrep 15.2.0";
const EXTRACTED = "ripgrep-15.2.0-x86_64-unknown-linux-musl";
const EXECUTABLE = 0o755;

const workflowSchema = z.object({
  jobs: z.record(
    z.string(),
    z.object({
      steps: z
        .array(
          z.object({
            env: z.record(z.string(), z.string()).optional(),
            name: z.string().optional(),
            run: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
});

// The step as the workflow declares it, so the test runs the script that CI runs.
const installStep = (): { env: Readonly<Record<string, string>>; run: string } => {
  const workflow = workflowSchema.parse(load(readFileSync(".github/workflows/pr-quality-gate.yml", "utf-8")));
  const step = present(
    workflow.jobs[JOB]?.steps?.find((candidate) => candidate.name === STEP),
    `job ${JOB} has no step "${STEP}"`,
  );
  return { env: step.env ?? {}, run: present(step.run, `step "${STEP}" has no run script`) };
};

// Stand-ins for the network, the checksum, and the archive. The tar stand-in writes an rg that prints FAKE_RG_LINE.
const stubs = (checksumStatus: number): Readonly<Record<string, string>> => ({
  curl: "exit 0",
  sha256sum: `printf '%s\\n' "$*" > "$CHECKSUM_LOG"\ncat >> "$CHECKSUM_LOG"\nexit ${checksumStatus}`,
  tar: [
    `mkdir -p "$4/${EXTRACTED}"`,
    `printf '%s\\n' '#!/bin/sh' 'echo "$FAKE_RG_LINE"' 'echo "features:+pcre2"' > "$4/${EXTRACTED}/rg"`,
    `chmod +x "$4/${EXTRACTED}/rg"`,
  ].join("\n"),
});

const tmpDirs: string[] = [];

interface StepRun {
  readonly checksumLog: string;
  readonly expectedBinDir: string;
  readonly githubPath: string;
  readonly result: SpawnSyncReturns<string>;
  readonly sha256: string;
}

const runStep = (versionLine: string, checksumStatus = 0): StepRun => {
  const root = mkdtempSync(path.join(tmpdir(), "ripgrep-install-step-"));
  tmpDirs.push(root);
  const bin = path.join(root, "stubs");
  const runnerTemp = path.join(root, "runner-temp");
  mkdirSync(bin);
  mkdirSync(runnerTemp);
  for (const [name, body] of Object.entries(stubs(checksumStatus))) {
    writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: EXECUTABLE });
  }
  const githubPathFile = path.join(root, "github-path");
  const checksumLogFile = path.join(root, "checksum-log");
  writeFileSync(githubPathFile, "");
  writeFileSync(checksumLogFile, "");
  const step = installStep();
  const result = spawnSync("bash", ["--noprofile", "--norc", "-e", "-c", step.run], {
    encoding: "utf-8",
    env: {
      ...step.env,
      CHECKSUM_LOG: checksumLogFile,
      FAKE_RG_LINE: versionLine,
      GITHUB_PATH: githubPathFile,
      PATH: `${bin}${path.delimiter}${process.env.PATH ?? ""}`,
      RUNNER_TEMP: runnerTemp,
      TMPDIR: root,
    },
  });
  return {
    checksumLog: readFileSync(checksumLogFile, "utf-8"),
    expectedBinDir: path.join(runnerTemp, "ripgrep-15.2.0/bin"),
    githubPath: readFileSync(githubPathFile, "utf-8"),
    result,
    sha256: present(step.env.RIPGREP_SHA256, `step "${STEP}" pins no RIPGREP_SHA256`),
  };
};

describe("ripgrep install step of the pull-request workflow", () => {
  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it.each(["ripgrep 15.2.0 (rev e89fff89ac)", "ripgrep 15.2.0"])("accepts the version line %s", (line) => {
    const run = runStep(line);

    expect(run.result.stderr).toBe("");
    expect(run.result.status).toBe(0);
    expect(run.githubPath).toBe(`${run.expectedBinDir}\n`);
  });

  it.each(["ripgrep 15.1.0 (rev abc)", "ripgrep 15.2.01 (rev abc)", "ripgrep 15.2.0 (rev abc) extra"])(
    "refuses the version line %s",
    (line) => {
      const run = runStep(line);

      expect(run.result.status).not.toBe(0);
      expect(run.result.stderr).toContain(`unexpected ripgrep version: ${line}`);
      expect(run.githubPath).toBe("");
    },
  );

  it("checks the archive against the pinned sha256", () => {
    const run = runStep("ripgrep 15.2.0");

    expect(run.checksumLog).toMatch(/^--check --strict\n/u);
    expect(run.checksumLog).toContain(`\n${run.sha256}  `);
    expect(run.checksumLog).toMatch(/\/ripgrep\.tar\.gz\n$/u);
  });

  it("stops before the install when the checksum does not match", () => {
    const run = runStep("ripgrep 15.2.0", 1);

    expect(run.result.status).not.toBe(0);
    expect(run.githubPath).toBe("");
  });
});
