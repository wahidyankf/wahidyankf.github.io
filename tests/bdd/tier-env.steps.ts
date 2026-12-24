/**
 * Step definitions for the APP_ENV tier loader feature, bound at the unit level.
 *
 * Covers: specs/behaviours/tier-env-loading.feature (the scenarios that need no real disk)
 *
 * The loader reads tier files through its injected `fileExists` and `loadFile` seams, backed here by an in-memory map,
 * and writes into an env record the scenario passes in. Nothing here touches the file system or process.env. The
 * scenario that loads a real file and runs a real build binds in tests/integration/tier-env.integration.test.ts.
 */
import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { describe, expect, it } from "vitest";
import { loadTierEnv, resolveTier } from "@/features/env/core/tier-env";
import type { EnvRecord } from "@/features/env/core/tier-env";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/tier-env-loading.feature"));

// The message of an error the loader raised, or an empty string for anything else.
const messageOf = (value: unknown): string => (value instanceof Error ? value.message : "");

const virtualFiles = new Map<string, string>();
let virtualDirectorySequence = 0;

function makeAppDir(): string {
  virtualDirectorySequence += 1;
  return path.join("/virtual", `tier-env-${virtualDirectorySequence}`);
}

function writeEnvFile(appDir: string, fileName: string, contents: string): void {
  virtualFiles.set(path.join(appDir, fileName), contents);
}

function fileExists(filePath: string): boolean {
  return virtualFiles.has(filePath);
}

// Parses one in-memory tier file into the values it defines; the first definition of a key wins, as in the file.
function parseMemoryFile(filePath: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of (virtualFiles.get(filePath) ?? "").split("\n")) {
    const separator = line.indexOf("=");
    if (separator < 1) {
      continue;
    }
    values[line.slice(0, separator)] ??= line.slice(separator + 1);
  }
  return values;
}

function loadFromMemory(appDir: string, env: Readonly<EnvRecord>): Readonly<Record<string, string>> {
  return loadTierEnv({
    appDir,
    env,
    fileExists,
    loadFile: (filePath) => parseMemoryFile(filePath),
  });
}

describeFeature(feature, ({ Scenario, ScenarioOutline, AfterEachScenario }) => {
  AfterEachScenario(() => {
    virtualFiles.clear();
  });

  Scenario("Loads the selected tier's file", ({ Given, When, Then }) => {
    let appDir = "";
    let env: EnvRecord = {};

    Given('only ".env.stag" exists in the app directory', () => {
      appDir = makeAppDir();
      writeEnvFile(appDir, ".env.stag", "SHARED_VAR=stag-value\nSTAG_ONLY_VAR=stag-only\n");
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag" };
      Object.assign(env, loadFromMemory(appDir, env));
    });

    // @scenario specs/behaviours/tier-env-loading.feature: Loads the selected tier's file
    Then('every variable defined in ".env.stag" is applied', () => {
      expect(env.SHARED_VAR).toBe("stag-value");
      expect(env.STAG_ONLY_VAR).toBe("stag-only");
    });
  });

  Scenario("Process env always wins over the tier file", ({ Given, When, Then, And }) => {
    let appDir = "";
    let env: EnvRecord = {};

    Given('".env.local" sets a variable to a file value', () => {
      appDir = makeAppDir();
      writeEnvFile(appDir, ".env.local", "SOME_VAR=file-value\n");
    });

    When('the process already has that variable set at tier "local"', () => {
      env = { APP_ENV: "local", SOME_VAR: "process-value" };
      Object.assign(env, loadFromMemory(appDir, env));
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
      appDir = makeAppDir();
      expect(fileExists(path.join(appDir, ".env.stag"))).toBe(false);
    });

    When('the loader runs with APP_ENV set to "stag"', () => {
      env = { APP_ENV: "stag", EXISTING_VAR: "already-set" };
      try {
        Object.assign(env, loadFromMemory(appDir, env));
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
      appDir = makeAppDir();
      writeEnvFile(appDir, ".env.stag", "VAR=value\n");
      writeEnvFile(appDir, file, "VAR=other\n");
    });

    When("the loader runs with APP_ENV set to a non-local tier", () => {
      try {
        loadFromMemory(appDir, { APP_ENV: "stag" });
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
      appDir = makeAppDir();
      writeEnvFile(appDir, ".env.local", "VAR=value\n");
      writeEnvFile(appDir, ".env", "VAR=other\n");
    });

    When('the loader runs with APP_ENV set to "local"', () => {
      try {
        loadFromMemory(appDir, { APP_ENV: "local" });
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

// Rule 1 of the loader contract (APP_ENV unset defaults to "local") is exercised directly against the pure
// `resolveTier` function rather than through a Gherkin scenario, so this is the sole place the default branch runs.
describe("resolveTier", () => {
  it("defaults to local when APP_ENV is unset", () => {
    expect(resolveTier({})).toBe("local");
  });

  it("defaults to local when APP_ENV is an empty string", () => {
    expect(resolveTier({ APP_ENV: "" })).toBe("local");
  });
});
