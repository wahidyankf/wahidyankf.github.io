import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { resolvePort } from "@/features/env/core/port";

// The fallback port the static server uses when no port variable names one, and the two ports the feature names.
const FALLBACK_PORT = 3000;
const WWW_PORT = 4010;
const OTHER_PORT = 5010;

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/configuration.feature"));

describeFeature(feature, ({ Scenario }) => {
  Scenario("The local server listens on the port named by WAHIDYANKF_WWW_PORT", ({ Given, When, Then, And }) => {
    let env: Readonly<Record<string, string | undefined>> = {};
    let port = 0;

    Given("WAHIDYANKF_WWW_PORT names one free port and PORT names another", () => {
      env = { WAHIDYANKF_WWW_PORT: String(WWW_PORT), PORT: String(OTHER_PORT) };
    });

    When("the static server starts", () => {
      port = resolvePort(env, FALLBACK_PORT);
    });

    Then("the server answers on the port named by WAHIDYANKF_WWW_PORT", () => {
      expect(port).toBe(WWW_PORT);
    });

    // @scenario specs/behaviours/configuration.feature: The local server listens on the port named by WAHIDYANKF_WWW_PORT
    And("the port named by PORT stays closed", () => {
      expect(resolvePort({ PORT: String(OTHER_PORT) }, FALLBACK_PORT)).toBe(FALLBACK_PORT);
    });
  });
});
