/**
 * Step definitions for the APP_ENV tier loader feature, bound at the integration level.
 *
 * Covers: specs/behaviours/tier-env-loading.feature (the scenario that loads a real tier file and runs a real build)
 *
 * The tier file is written into an isolated temporary directory and the loader reads it from disk. A real `vite build`
 * of a fixture whose config calls the loader first proves the wiring the way vite.config.ts uses it. Each directory is
 * removed after its scenario.
 */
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
import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { loadTierEnv } from "@/features/env/core/tier-env";
import type { EnvRecord } from "@/features/env/core/tier-env";

// The message of an error the loader raised, or an empty string for anything else.
const messageOf = (value: unknown): string => (value instanceof Error ? value.message : "");

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/tier-env-loading.feature"));

const workspaceRoot = path.resolve(import.meta.dirname, "../..");
const tmpDirs: string[] = [];

// Integration proves the app wiring the loader sits in: a real `vite build` of a fixture whose config calls
// loadTierEnv() first, the same position vite.config.ts gives it.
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
      "Object.assign(process.env, loadTierEnv());\n" +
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
  return assetFiles.map((file) => readFileSync(path.join(appDir, "dist", "assets", file), "utf-8")).join("\n");
}

function makeTmpAppDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "tier-env-test-"));
  tmpDirs.push(dir);
  return dir;
}

describeFeature(feature, ({ Scenario, ScenarioOutline, AfterEachScenario }) => {
  AfterEachScenario(() => {
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  Scenario("Loads the selected tier's file", ({ Given, When, Then }) => {
    let appDir = "";
    let env: EnvRecord = {};
    let buildOutput = "";

    Given('only ".env.stag" exists in the app directory', () => {
      appDir = makeTmpAppDir();
      writeFileSync(path.join(appDir, ".env.stag"), "SHARED_VAR=stag-value\nSTAG_ONLY_VAR=stag-only\n", "utf-8");
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag" };
      Object.assign(env, loadTierEnv({ appDir, env }));
      buildOutput = runViteBuildFixture(appDir);
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Loads the selected tier's file
    Then('every variable defined in ".env.stag" is applied', () => {
      expect(env.SHARED_VAR).toBe("stag-value");
      expect(env.STAG_ONLY_VAR).toBe("stag-only");
      expect(buildOutput).toContain("BUILD_VALUES:stag-value|stag-only");
    });
  });

  Scenario("Process env always wins over the tier file", ({ Given, When, Then, And }) => {
    let appDir = "";
    let env: EnvRecord = {};

    Given('".env.local" sets a variable to a file value', () => {
      appDir = makeTmpAppDir();
      writeFileSync(path.join(appDir, ".env.local"), "SOME_VAR=file-value\n", "utf-8");
    });

    When('the process already has that variable set at tier "local"', () => {
      env = { APP_ENV: "local", SOME_VAR: "process-value" };
      Object.assign(env, loadTierEnv({ appDir, env }));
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
      expect(existsSync(path.join(appDir, ".env.stag"))).toBe(false);
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag", EXISTING_VAR: "already-set" };
      try {
        Object.assign(env, loadTierEnv({ appDir, env }));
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
      writeFileSync(path.join(appDir, ".env.stag"), "VAR=value\n", "utf-8");
      writeFileSync(path.join(appDir, file), "VAR=other\n", "utf-8");
    });

    When("the loader runs with APP_ENV set to a non-local tier", () => {
      try {
        loadTierEnv({ appDir, env: { APP_ENV: "stag" } });
      } catch (error) {
        thrown = error;
      }
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Fails loudly on a stray auto-loaded env file
    Then('the loader throws, naming "<file>" and the correct ".env.<tier>" replacement', () => {
      expect(thrown).toBeInstanceOf(Error);
      expect(messageOf(thrown)).toContain(file);
      expect(messageOf(thrown)).toContain(".env.stag");
    });
  });

  Scenario("Tolerates a stray file at the local tier", ({ Given, When, Then }) => {
    let appDir = "";
    let thrown: unknown;

    Given('a stray ".env" sits beside ".env.local"', () => {
      appDir = makeTmpAppDir();
      writeFileSync(path.join(appDir, ".env.local"), "VAR=value\n", "utf-8");
      writeFileSync(path.join(appDir, ".env"), "VAR=other\n", "utf-8");
    });

    When('the loader runs with APP_ENV set to "local"', () => {
      try {
        loadTierEnv({ appDir, env: { APP_ENV: "local" } });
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
