import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { resolvePort } from "@/features/env/core/port";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/configuration.feature"));

describeFeature(feature, ({ Scenario }) => {
  Scenario("The local server listens on the port named by WAHIDYANKF_WWW_PORT", ({ Given, When, Then, And }) => {
    let env: Record<string, string | undefined> = {};
    let port = 0;

    Given("WAHIDYANKF_WWW_PORT names one free port and PORT names another", () => {
      env = { WAHIDYANKF_WWW_PORT: "4010", PORT: "5010" };
    });

    When("the static server starts", () => {
      port = resolvePort(env, 3000);
    });

    Then("the server answers on the port named by WAHIDYANKF_WWW_PORT", () => {
      expect(port).toBe(4010);
    });

    // @scenario specs/behaviours/configuration.feature: The local server listens on the port named by WAHIDYANKF_WWW_PORT
    And("the port named by PORT stays closed", () => {
      expect(resolvePort({ PORT: "5010" }, 3000)).toBe(3000);
    });
  });
});
