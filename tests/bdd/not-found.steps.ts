import path from "node:path";
import React from "react";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { cleanup, render, screen } from "@testing-library/react";
import { expect } from "vitest";
import { NotFound } from "@/routes/__root";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/not-found.feature"));

describeFeature(feature, ({ Scenario, Background, AfterEachScenario }) => {
  AfterEachScenario(cleanup);

  Background(({ Given }) => {
    Given("the app is running", () => {
      globalThis.history.replaceState({}, "", "/");
    });
  });

  Scenario("An unknown address shows the page-not-found message", ({ When, Then, And }) => {
    When("a visitor opens an address the site does not have", () => {
      globalThis.history.replaceState({}, "", "/no-such-page");
      render(React.createElement(NotFound));
    });

    Then('the page shows "404: This page could not be found."', () => {
      expect(screen.getByRole("heading", { level: 1, name: "404: This page could not be found." })).toBeInTheDocument();
    });

    // @scenario specs/behaviours/not-found.feature: An unknown address shows the page-not-found message
    And("the browser tab is titled as a page that was not found", () => {
      expect(document.title).toContain("Page not found");
    });
  });
});
