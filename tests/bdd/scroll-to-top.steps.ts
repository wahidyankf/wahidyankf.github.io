import path from "node:path";
import React from "react";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, vi } from "vitest";
import { ScrollToTop } from "@/features/ui/shell/scroll-to-top";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/scroll-to-top.feature"));

const BUTTON_NAME = "Scroll to top";

const SCROLLED_OFFSET = 400;

describeFeature(feature, ({ Scenario, Background, AfterEachScenario }) => {
  AfterEachScenario(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  Background(({ Given }) => {
    Given("the app is running", () => {
      vi.spyOn(globalThis, "scrollTo").mockImplementation((): void => {
        // The page does not scroll in the test environment, so the mocked scroll has nothing to do.
      });
    });
  });

  Scenario(
    "The scroll-to-top button appears after scrolling down and returns the visitor to the top",
    ({ When, Then }) => {
      When("a visitor opens a page", () => {
        render(React.createElement(ScrollToTop));
      });

      Then("no scroll-to-top button is shown", () => {
        expect(screen.queryByRole("button", { name: BUTTON_NAME })).toBeNull();
      });

      When("the visitor scrolls down the page", () => {
        vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(SCROLLED_OFFSET);
        fireEvent.scroll(globalThis.window);
      });

      Then("a scroll-to-top button is shown", () => {
        expect(screen.getByRole("button", { name: BUTTON_NAME })).toBeInTheDocument();
      });

      When("the visitor clicks the scroll-to-top button", () => {
        fireEvent.click(screen.getByRole("button", { name: BUTTON_NAME }));
      });

      // @scenario specs/behaviours/scroll-to-top.feature: The scroll-to-top button appears after scrolling down and returns the visitor to the top
      Then("the page scrolls back to the top", () => {
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
      });
    },
  );
});
