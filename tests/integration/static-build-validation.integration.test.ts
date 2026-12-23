import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { publicRoutes } from "../../scripts/static-routes";

const workspaceRoot = path.resolve(import.meta.dirname, "../..");
const tsx = path.join(workspaceRoot, "node_modules/.bin/tsx");
const validator = path.join(workspaceRoot, "scripts/validate-static-routes.ts");
const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/static-build-validation.feature"));

const tmpDirs: string[] = [];

// A build directory in which every public route is written with its expected content.
function makeBuildDirectory(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "static-build-validation-"));
  tmpDirs.push(dir);
  for (const route of publicRoutes) {
    const file = path.join(dir, route.path);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${route.marker}\n`);
  }
  return dir;
}

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
  AfterEachScenario(() => {
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  Scenario(
    "The static build check names every missing route and every route rendered without its content",
    ({ Given, And, When, Then }) => {
      let build = "";
      let result: SpawnSyncReturns<string> | undefined;

      Given("a static build is missing the /cv route", () => {
        build = makeBuildDirectory();
        rmSync(path.join(build, "cv/index.html"));
      });

      And("a static build renders the /personal-projects route without its content", () => {
        writeFileSync(path.join(build, "personal-projects/index.html"), "<!doctype html>\n");
      });

      When("the static build check runs", () => {
        result = spawnSync(tsx, [validator, build], { cwd: workspaceRoot, encoding: "utf8" });
      });

      Then("the check fails", () => {
        expect(result?.status).toBe(1);
      });

      // @scenario specs/behaviours/static-build-validation.feature: The static build check names every missing route and every route rendered without its content
      And("the failure names both routes", () => {
        const stderr = result?.stderr ?? "";
        expect(stderr).toContain("cv/index.html");
        expect(stderr).toContain("personal-projects/index.html");
      });
    },
  );
});
