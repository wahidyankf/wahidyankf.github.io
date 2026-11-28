/**
 * Step definitions for the APP_ENV tier loader feature.
 *
 * Covers: specs/behaviours/tier-env-loading.feature
 *
 * Unit execution uses an injected in-memory filesystem; Integration execution uses isolated real
 * temporary directories. Both supply an isolated env record rather than mutating process state.
 */
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { loadFeature, describeFeature } from "@amiceli/vitest-cucumber";
import { describe, expect, it } from "vitest";
import { loadTierEnv, resolveTier, type EnvRecord } from "@/features/env/core/tier-env";
import { behaviourTestLayer } from "./test-layer";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/tier-env-loading.feature"));

const tmpDirs: string[] = [];
const virtualFiles = new Map<string, string>();
let virtualDirectorySequence = 0;

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Integration proves the app wiring the loader sits in: a real `vite build` of a fixture whose
// config calls loadTierEnv() first, the same position vite.config.ts gives it.
function runViteBuildFixture(appDir: string): string {
  const fixtureLibrary = path.join(appDir, "lib");
  mkdirSync(fixtureLibrary, { recursive: true });
  copyFileSync(
    path.join(workspaceRoot, "src/features/env/core", "tier-env.ts"),
    path.join(fixtureLibrary, "tier-env.ts"),
  );
  writeFileSync(path.join(appDir, "package.json"), JSON.stringify({ private: true, type: "module" }));
  writeFileSync(
    path.join(appDir, "vite.config.ts"),
    'import { loadTierEnv } from "./lib/tier-env.ts";\n' +
      "loadTierEnv();\n" +
      'import { defineConfig } from "vite";\n' +
      "export default defineConfig({\n" +
      "  define: {\n" +
      "    __SHARED_VAR__: JSON.stringify(process.env.SHARED_VAR ?? ''),\n" +
      "    __STAG_ONLY_VAR__: JSON.stringify(process.env.STAG_ONLY_VAR ?? ''),\n" +
      "  },\n" +
      "});\n",
  );
  writeFileSync(
    path.join(appDir, "index.html"),
    '<!doctype html>\n<html lang="en">\n  <body>\n    <script type="module" src="/main.js"></script>\n  </body>\n</html>\n',
  );
  writeFileSync(
    path.join(appDir, "main.js"),
    'export const buildValues = "BUILD_VALUES:" + __SHARED_VAR__ + "|" + __STAG_ONLY_VAR__;\n' +
      "document.body.dataset.buildValues = buildValues;\n",
  );
  symlinkSync(path.join(workspaceRoot, "node_modules"), path.join(appDir, "node_modules"), "dir");

  const buildEnv: NodeJS.ProcessEnv = { ...process.env, APP_ENV: "stag" };
  delete buildEnv.SHARED_VAR;
  delete buildEnv.STAG_ONLY_VAR;
  execFileSync(path.join(workspaceRoot, "node_modules/.bin/vite"), ["build"], {
    cwd: appDir,
    env: buildEnv,
    stdio: "pipe",
    timeout: 60_000,
  });
  const assetFiles = readdirSync(path.join(appDir, "dist", "assets"));
  return assetFiles.map((file) => readFileSync(path.join(appDir, "dist", "assets", file), "utf8")).join("\n");
}

function makeTmpAppDir(): string {
  if (behaviourTestLayer === "unit") {
    virtualDirectorySequence += 1;
    return path.join("/virtual", `tier-env-${virtualDirectorySequence}`);
  }
  const dir = mkdtempSync(path.join(tmpdir(), "tier-env-test-"));
  tmpDirs.push(dir);
  return dir;
}

function writeEnvFile(appDir: string, fileName: string, contents: string): void {
  if (behaviourTestLayer === "unit") {
    virtualFiles.set(path.join(appDir, fileName), contents);
    return;
  }
  writeFileSync(path.join(appDir, fileName), contents, "utf-8");
}

function fileExists(filePath: string): boolean {
  return behaviourTestLayer === "unit" ? virtualFiles.has(filePath) : existsSync(filePath);
}

function loadAtCurrentLayer(appDir: string, env: EnvRecord): void {
  if (behaviourTestLayer === "integration") {
    loadTierEnv({ appDir, env });
    return;
  }

  loadTierEnv({
    appDir,
    env,
    fileExists,
    loadFile: (filePath, targetEnv) => {
      for (const line of (virtualFiles.get(filePath) ?? "").split("\n")) {
        const separator = line.indexOf("=");
        if (separator < 1) continue;
        const key = line.slice(0, separator);
        if (targetEnv[key] === undefined) {
          targetEnv[key] = line.slice(separator + 1);
        }
      }
    },
  });
}

function cleanupTmpDirs(): void {
  for (const dir of tmpDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
  virtualFiles.clear();
}

describeFeature(feature, ({ Scenario, ScenarioOutline, AfterEachScenario }) => {
  AfterEachScenario(() => {
    cleanupTmpDirs();
  });

  Scenario("Loads the selected tier's file", ({ Given, When, Then }) => {
    let appDir = "";
    let env: EnvRecord = {};
    let buildOutput: string | undefined;

    Given('only ".env.stag" exists in the app directory', () => {
      appDir = makeTmpAppDir();
      writeEnvFile(appDir, ".env.stag", "SHARED_VAR=stag-value\nSTAG_ONLY_VAR=stag-only\n");
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag" };
      loadAtCurrentLayer(appDir, env);
      if (behaviourTestLayer === "integration") {
        buildOutput = runViteBuildFixture(appDir);
      }
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Loads the selected tier's file
    Then('every variable defined in ".env.stag" is applied', () => {
      expect(env.SHARED_VAR).toBe("stag-value");
      expect(env.STAG_ONLY_VAR).toBe("stag-only");
      if (behaviourTestLayer === "integration") {
        expect(buildOutput).toContain("BUILD_VALUES:stag-value|stag-only");
      }
    });
  });

  Scenario("Process env always wins over the tier file", ({ Given, When, Then, And }) => {
    let appDir = "";
    let env: EnvRecord = {};

    Given('".env.local" sets a variable to a file value', () => {
      appDir = makeTmpAppDir();
      writeEnvFile(appDir, ".env.local", "SOME_VAR=file-value\n");
    });

    When('the process already has that variable set at tier "local"', () => {
      env = { APP_ENV: "local", SOME_VAR: "process-value" };
      loadAtCurrentLayer(appDir, env);
    });

    Then("the process value is used", () => {
      expect(env.SOME_VAR).toBe("process-value");
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Process env always wins over the tier file
    And('the ".env.local" value is not applied over it', () => {
      expect(env.SOME_VAR).toBe("process-value");
    });
  });

  Scenario("Tolerates a missing tier file", ({ Given, When, Then, And }) => {
    let appDir = "";
    let env: EnvRecord = {};
    let thrown: unknown;

    Given('no ".env.stag" file exists in the app directory', () => {
      appDir = makeTmpAppDir();
      expect(fileExists(path.join(appDir, ".env.stag"))).toBe(false);
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag", EXISTING_VAR: "already-set" };
      try {
        loadAtCurrentLayer(appDir, env);
      } catch (error) {
        thrown = error;
      }
    });

    Then("the loader does not throw", () => {
      expect(thrown).toBeUndefined();
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Tolerates a missing tier file
    And("the process environment is left otherwise untouched", () => {
      expect(env.EXISTING_VAR).toBe("already-set");
    });
  });

  ScenarioOutline("Fails loudly on a stray auto-loaded env file", ({ Given, When, Then }, examples) => {
    const file = String(examples.file ?? "");
    let appDir = "";
    let thrown: unknown;

    Given('a stray "<file>" sits beside the tier file', () => {
      appDir = makeTmpAppDir();
      writeEnvFile(appDir, ".env.stag", "VAR=value\n");
      writeEnvFile(appDir, file, "VAR=other\n");
    });

    When("the loader runs with APP_ENV set to a non-local tier", () => {
      try {
        loadAtCurrentLayer(appDir, { APP_ENV: "stag" });
      } catch (error) {
        thrown = error;
      }
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Fails loudly on a stray auto-loaded env file
    Then('the loader throws, naming "<file>" and the correct ".env.<tier>" replacement', () => {
      expect(thrown).toBeInstanceOf(Error);
      expect((thrown as Error).message).toContain(file);
      expect((thrown as Error).message).toContain(".env.stag");
    });
  });

  Scenario("Tolerates a stray file at the local tier", ({ Given, When, Then }) => {
    let appDir = "";
    let thrown: unknown;

    Given('a stray ".env" sits beside ".env.local"', () => {
      appDir = makeTmpAppDir();
      writeEnvFile(appDir, ".env.local", "VAR=value\n");
      writeEnvFile(appDir, ".env", "VAR=other\n");
    });

    When('the loader runs with APP_ENV set to "local"', () => {
      try {
        loadAtCurrentLayer(appDir, { APP_ENV: "local" });
      } catch (error) {
        thrown = error;
      }
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Tolerates a stray file at the local tier
    Then("the loader does not throw", () => {
      expect(thrown).toBeUndefined();
    });
  });
});

// Rule 1 of the loader contract (APP_ENV unset defaults to "local") is exercised directly against
// the pure `resolveTier` function rather than through a Gherkin scenario — every scenario above
// always supplies a concrete APP_ENV, so this is the sole place the default branch executes.
describe("resolveTier", () => {
  it("defaults to local when APP_ENV is unset", () => {
    expect(resolveTier({})).toBe("local");
  });

  it("defaults to local when APP_ENV is an empty string", () => {
    expect(resolveTier({ APP_ENV: "" })).toBe("local");
  });
});
