import path from "node:path";
import React from "react";
import { loadFeature, describeFeature } from "@amiceli/vitest-cucumber";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import type { BoundFunctions, queries } from "@testing-library/react";
import { expect, vi } from "vitest";
import { PersonalProjectsContent } from "@/features/personal-projects/shell/personal-projects-content";
import { projects } from "@/features/personal-projects/core/projects";

const mockPush = vi.fn<(path: string) => void>();

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    Link: ({
      to,
      children,
      className,
    }: {
      readonly to: string;
      readonly children: string;
      readonly className?: string;
    }) => React.createElement("a", { className, href: to }, children),
    useLocation: () => ({ pathname: "/personal-projects" }),
    useRouter: () => ({ history: { push: mockPush, replace: vi.fn<(path: string) => void>() } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => React.createElement("div", { "data-testid": "navigation" }, "Navigation"),
}));

// The scenario's card lookup: the rendered element of a project, which every card test reads through.
function cardOf(index: number): BoundFunctions<typeof queries> {
  const card = document.querySelector(`#project-${index}`);
  if (!(card instanceof HTMLElement)) {
    throw new TypeError(`project card ${index} is not rendered`);
  }
  return within(card);
}

// DOM cleanup runs after each scenario, allowing Then to inspect the component
// instance mounted by When while keeping scenarios isolated.
const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/personal-projects.feature"));

describeFeature(feature, ({ Scenario, Background, AfterEachScenario }) => {
  AfterEachScenario(cleanup);
  Background(({ Given }) => {
    Given("the app is running", () => {
      mockPush.mockClear();
      globalThis.history.replaceState({}, "", "/personal-projects");
    });
  });

  Scenario("Personal projects page renders the heading", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Personal projects page renders the heading
    Then('the H1 shows "Independent Projects"', () => {
      expect(screen.getByRole("heading", { level: 1, name: "Independent Projects" })).toBeInTheDocument();
    });
  });

  Scenario("Personal projects page renders a search input", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Personal projects page renders a search input
    Then('a search input with placeholder "Search projects..." is visible', () => {
      expect(screen.getByPlaceholderText("Search projects...")).toBeInTheDocument();
    });
  });

  Scenario("Personal projects page lists at least one project card", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Personal projects page lists at least one project card
    Then("at least one project card is visible", () => {
      const headings = screen.getAllByRole("heading", { level: 2 });
      expect(headings.length).toBeGreaterThan(0);
    });
  });

  Scenario("Each project card exposes external links where applicable", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Each project card exposes external links where applicable
    Then(
      "every project card exposes a Repository, Website, or YouTube link where the project has that resource",
      () => {
        for (const [index, project] of projects.entries()) {
          const cardScope = cardOf(index);
          for (const [resource, href] of Object.entries(project.links)) {
            const link = cardScope.getByRole("link", {
              name: new RegExp(`^${resource}$`, "iu"),
            });
            expect(link).toHaveAttribute("href", href);
            expect(link).toHaveAttribute("target", "_blank");
            expect(link).toHaveAttribute("rel", "noopener noreferrer");
          }
        }
      },
    );
  });

  Scenario("Each project card shows how long the project has been running", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Each project card shows how long the project has been running
    Then("every project card shows a duration next to its start date", () => {
      for (const [index] of projects.entries()) {
        const durationMatches = cardOf(index).getAllByText((_content, element) =>
          /\(\d+\s+(?:year|month)/iu.test(element?.textContent ?? ""),
        );
        expect(durationMatches.length).toBeGreaterThan(0);
      }
    });
  });

  Scenario("Each project card exposes clickable skill tags", ({ When, Then }) => {
    When("a visitor opens the personal projects page", () => {
      globalThis.history.replaceState({}, "", "/personal-projects");
      render(React.createElement(PersonalProjectsContent));
    });

    // @scenario specs/behaviours/personal-projects.feature: Each project card exposes clickable skill tags
    Then("every project card exposes at least one clickable skill tag", () => {
      for (const [index] of projects.entries()) {
        expect(cardOf(index).getAllByRole("button").length).toBeGreaterThan(0);
      }
    });
  });

  Scenario("Clicking a skill tag filters the project list", ({ When, Then }) => {
    When('a visitor opens the personal projects page and clicks the "TypeScript" skill tag', () => {
      render(React.createElement(PersonalProjectsContent));
      fireEvent.click(screen.getAllByRole("button", { name: "TypeScript" }).at(0) ?? document.body);
    });

    // @scenario specs/behaviours/personal-projects.feature: Clicking a skill tag filters the project list
    Then("the URL becomes /personal-projects?search=TypeScript", () => {
      expect(mockPush).toHaveBeenCalledWith("/personal-projects?search=TypeScript");
    });
  });
});
