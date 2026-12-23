import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { describeStaticRouteFailure, publicRoutes, validateStaticRoutes } from "../../scripts/static-routes";
import type { StaticRouteReport } from "../../scripts/static-routes";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/static-build-validation.feature"));

describeFeature(feature, ({ Scenario }) => {
  Scenario(
    "The static build check names every missing route and every route rendered without its content",
    ({ Given, And, When, Then }) => {
      const files = new Map<string, string>();
      let report: StaticRouteReport = { ok: true, missing: [], withoutContent: [] };

      Given("a static build is missing the /cv route", () => {
        for (const route of publicRoutes) {
          files.set(route.path, route.marker);
        }
        files.delete("cv/index.html");
      });

      And("a static build renders the /personal-projects route without its content", () => {
        files.set("personal-projects/index.html", "<!doctype html>");
      });

      When("the static build check runs", () => {
        report = validateStaticRoutes({
          exists: (file) => files.has(file),
          read: (file) => files.get(file) ?? "",
        });
      });

      Then("the check fails", () => {
        expect(report.ok).toBe(false);
      });

      // @scenario specs/behaviours/static-build-validation.feature: The static build check names every missing route and every route rendered without its content
      And("the failure names both routes", () => {
        const failure = describeStaticRouteFailure(report);
        expect(failure).toContain("cv/index.html");
        expect(failure).toContain("personal-projects/index.html");
      });
    },
  );
});
