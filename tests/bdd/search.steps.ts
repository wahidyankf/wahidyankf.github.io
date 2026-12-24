import path from "node:path";
import React from "react";
import { loadFeature, describeFeature } from "@amiceli/vitest-cucumber";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { expect, vi } from "vitest";
import { HomeContent } from "@/features/home/shell/home-content";
import { CvContent } from "@/features/cv/shell/cv-content";
import { PersonalProjectsContent } from "@/features/personal-projects/shell/personal-projects-content";
import { filterProjects, projects } from "@/features/personal-projects/core/projects";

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
    useLocation: () => ({ pathname: "/" }),
    useRouter: () => ({ history: { push: mockPush, replace: vi.fn<(path: string) => void>() } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => React.createElement("div", { "data-testid": "navigation" }, "Navigation"),
}));

// DOM cleanup runs after each scenario, so assertion steps inspect the state
// produced by the preceding action instead of remounting their subject.
const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/search.feature"));

describeFeature(feature, ({ Scenario, Background, AfterEachScenario }) => {
  AfterEachScenario(cleanup);
  Background(({ Given }) => {
    Given("the app is running", () => {
      mockPush.mockClear();
      globalThis.history.replaceState({}, "", "/");
    });
  });

  Scenario("Typing a term updates the URL query string", ({ When, And, Then }) => {
    When("a visitor opens the home page", () => {
      globalThis.history.replaceState({}, "", "/");
    });

    And('the visitor types "TypeScript" in the search input', () => {
      render(React.createElement(HomeContent));
      const input = screen.getByPlaceholderText("Search skills, languages, or frameworks...");
      fireEvent.change(input, { target: { value: "TypeScript" } });
    });

    // @scenario specs/behaviours/search.feature: Typing a term updates the URL query string
    Then("the URL becomes /?search=TypeScript", () => {
      expect(mockPush).toHaveBeenCalledWith("/?search=TypeScript");
    });
  });

  Scenario("Matching content is highlighted with a yellow mark", ({ When, Then }) => {
    When('a visitor opens the home page with search term "TypeScript"', () => {
      globalThis.history.replaceState({}, "", "/?search=TypeScript");
      render(React.createElement(HomeContent));
    });

    // @scenario specs/behaviours/search.feature: Matching content is highlighted with a yellow mark
    Then('the matching pill wraps "TypeScript" in a mark element', () => {
      const marks = [...document.querySelectorAll("mark")];
      expect(marks.some((mark) => /TypeScript/iu.test(mark.textContent))).toBe(true);
    });
  });

  Scenario("Non-matching About Me shows a placeholder", ({ When, Then }) => {
    When('a visitor opens the home page with search term "NoSuchTerm"', () => {
      globalThis.history.replaceState({}, "", "/?search=NoSuchTerm");
      render(React.createElement(HomeContent));
    });

    // @scenario specs/behaviours/search.feature: Non-matching About Me shows a placeholder
    Then('the About Me card shows "No matching content in the About Me section."', () => {
      expect(screen.getByText("No matching content in the About Me section.")).toBeInTheDocument();
    });
  });

  Scenario("Clicking a skill pill navigates to the CV with scrollTop", ({ When, And, Then }) => {
    When("a visitor opens the home page", () => {
      globalThis.history.replaceState({}, "", "/");
    });

    And('the visitor clicks the "TypeScript" skill pill', () => {
      render(React.createElement(HomeContent));
      fireEvent.click(screen.getByRole("button", { name: "TypeScript" }));
    });

    // @scenario specs/behaviours/search.feature: Clicking a skill pill navigates to the CV with scrollTop
    Then("the URL becomes /cv?search=TypeScript&scrollTop=true", () => {
      expect(mockPush).toHaveBeenCalledWith("/cv?search=TypeScript&scrollTop=true");
    });
  });
  Scenario("Clearing the search box empties the term and removes it from the URL", ({ When, And, Then }) => {
    When('a visitor opens the home page with search term "TypeScript"', () => {
      globalThis.history.replaceState({}, "", "/?search=TypeScript");
      render(React.createElement(HomeContent));
    });

    And("the visitor clears the search box", () => {
      fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    });

    Then("the search box is empty", () => {
      expect(screen.getByPlaceholderText("Search skills, languages, or frameworks...")).toHaveValue("");
    });

    // @scenario specs/behaviours/search.feature: Clearing the search box empties the term and removes it from the URL
    And("the URL becomes /", () => {
      expect(mockPush).toHaveBeenLastCalledWith("/");
    });
  });

  Scenario("Search ignores letter case on the personal projects page and the CV", ({ When, Then }) => {
    When('a visitor opens the personal projects page with search term "typescript"', () => {
      globalThis.history.replaceState({}, "", "/personal-projects?search=typescript");
      render(React.createElement(PersonalProjectsContent));
    });

    Then("the projects that name TypeScript are listed", () => {
      const named = filterProjects(projects, "TypeScript");
      expect(named.length).toBeGreaterThan(0);
      for (const project of named) {
        expect(screen.getByRole("heading", { level: 2, name: project.title })).toBeInTheDocument();
      }
    });

    When('a visitor opens the CV page with search term "typescript"', () => {
      cleanup();
      globalThis.history.replaceState({}, "", "/cv?search=typescript");
      render(React.createElement(CvContent));
    });

    // @scenario specs/behaviours/search.feature: Search ignores letter case on the personal projects page and the CV
    Then("the CV entries that name TypeScript are listed", () => {
      expect(screen.getAllByText("TypeScript", { selector: "mark" }).length).toBeGreaterThan(0);
    });
  });
});
