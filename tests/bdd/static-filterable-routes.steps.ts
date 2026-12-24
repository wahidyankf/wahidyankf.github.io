import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadFeature, describeFeature } from "@amiceli/vitest-cucumber";
import { cleanup, render, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import { buildRobots, buildSitemap } from "@/features/seo/core/seo";
import { Route as IndexRoute } from "@/routes/index";
import { Route as CvRoute } from "@/routes/cv";
import { Route as ProjectsRoute } from "@/routes/personal-projects";
import { CvContent } from "@/features/cv/shell/cv-content";

const mockPush = vi.fn<(path: string) => void>();
const mockReplace = vi.fn<(path: string) => void>();
let renderedCv: HTMLElement | undefined;
// The page component a route exports. A route without one fails the scenario that renders it.
function componentOf<T extends React.ComponentType>(component: T | undefined, pathname: string): T {
  if (!component) {
    throw new Error(`Route ${pathname} exports no component.`);
  }
  return component;
}

const publicPortfolioPages: readonly { readonly Component: React.ComponentType; readonly content: string }[] = [
  { Component: componentOf(IndexRoute.options.component, "/"), content: "Welcome to My Portfolio" },
  { Component: componentOf(CvRoute.options.component, "/cv"), content: "Curriculum Vitae" },
  { Component: componentOf(ProjectsRoute.options.component, "/personal-projects"), content: "Independent Projects" },
];
let renderedStaticPortfolioPages: string[] = [];
let crawlerRobots: ReturnType<typeof buildRobots> | undefined;
let crawlerSitemap: ReturnType<typeof buildSitemap> | undefined;

function getRenderedCv(): HTMLElement {
  if (!renderedCv) {
    throw new Error("The shared CV URL must be opened before asserting its filtered state.");
  }

  return renderedCv;
}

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
    useLocation: () => ({ pathname: "/cv" }),
    useRouter: () => ({ history: { push: mockPush, replace: mockReplace } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => React.createElement("div", { "data-testid": "navigation" }, "Navigation"),
}));

vi.mock("@/features/ui/shell", () => ({
  HighlightText: ({ text }: Readonly<{ text: string }>) => React.createElement("span", null, text),
  SearchComponent: ({ searchTerm, placeholder }: Readonly<{ searchTerm: string; placeholder: string }>) =>
    React.createElement("input", {
      "data-testid": "search-component",
      placeholder,
      readOnly: true,
      value: searchTerm,
    }),
}));

const { DURATION_MONTHS } = vi.hoisted(() => ({ DURATION_MONTHS: 12 }));

vi.mock("@/features/cv/core/data", () => ({
  calculateDuration: vi.fn<() => number>(() => DURATION_MONTHS),
  calculateTotalDuration: vi.fn<() => number>(() => DURATION_MONTHS),
  contactLinkEntries: (links: Readonly<Record<string, string>>): [string, string][] => Object.entries(links),
  cvData: [
    {
      details: ["Leads the engineering organization."],
      frameworks: ["Next.js"],
      organization: "Hijra",
      period: "March 2025 - Present",
      programmingLanguages: ["TypeScript"],
      skills: ["Software Engineering"],
      title: "Head of Engineering - Hijra Bank",
      type: "work",
    },
    {
      details: ["Credential ID: database-design"],
      organization: "Educative, Inc.",
      period: "June 2021",
      title: "Database Design Fundamentals for Software Engineers",
      type: "certification",
    },
  ],
  formatDuration: (duration: number) => `${duration} months`,
  getTopAISkillsLastFiveYears: () => [],
  getTopFrameworksLastFiveYears: () => [],
  getTopLanguagesLastFiveYears: () => [],
  getTopSkillsLastFiveYears: () => [],
  parseDate: vi.fn<(date: string) => Date>((date: string) => new Date(date)),
}));

const feature = await loadFeature(`${process.cwd()}/specs/behaviours/static-filterable-routes.feature`);

describeFeature(feature, ({ Scenario, Background, AfterEachScenario }) => {
  AfterEachScenario(() => {
    cleanup();
    renderedCv = undefined;
  });
  Background(({ Given }) => {
    Given("the app is running", () => {
      renderedCv = undefined;
      globalThis.history.replaceState({}, "", "/cv");
    });
  });

  Scenario("Search-filtered portfolio routes are static yet still filterable", ({ When, Then, And }) => {
    When('a visitor opens the shared CV search URL for "TypeScript"', () => {
      globalThis.history.replaceState({}, "", "/cv?search=TypeScript");
      const { container } = render(React.createElement(CvContent));
      renderedCv = container;
    });

    Then('the CV search input is prefilled with "TypeScript"', () => {
      expect(new URLSearchParams(globalThis.location.search).get("search")).toBe("TypeScript");
      expect(within(getRenderedCv()).getByPlaceholderText("Search CV entries...")).toHaveValue("TypeScript");
    });

    And('the "Head of Engineering - Hijra Bank" entry is visible', () => {
      expect(within(getRenderedCv()).getByText("Head of Engineering - Hijra Bank")).toBeVisible();
    });

    // @scenario specs/behaviours/static-filterable-routes.feature: Search-filtered portfolio routes are static yet still filterable
    And('the "Database Design Fundamentals for Software Engineers" entry is hidden', () => {
      expect(
        within(getRenderedCv()).queryByText("Database Design Fundamentals for Software Engineers"),
      ).not.toBeInTheDocument();
    });
  });

  Scenario("Public portfolio routes are available from the production server", ({ When, Then }) => {
    When("a visitor requests every public portfolio page", () => {
      renderedStaticPortfolioPages = publicPortfolioPages.map(({ Component }) =>
        renderToStaticMarkup(React.createElement(Component)),
      );
    });

    // @scenario specs/behaviours/static-filterable-routes.feature: Public portfolio routes are available from the production server
    Then("each public portfolio page responds with a successful HTML document", () => {
      expect(renderedStaticPortfolioPages).toHaveLength(publicPortfolioPages.length);
      for (const [index, page] of renderedStaticPortfolioPages.entries()) {
        expect(page).toContain(publicPortfolioPages.at(index)?.content);
      }
    });
  });

  Scenario("Crawlers receive discovery directives for every public route", ({ When, Then, And }) => {
    When("a crawler requests the robots and sitemap routes", () => {
      crawlerRobots = buildRobots();
      crawlerSitemap = buildSitemap();
    });

    Then("robots permits crawling and names the canonical sitemap", () => {
      expect(crawlerRobots).toEqual({
        rules: [{ allow: "/", userAgent: "*" }],
        sitemap: "https://wahidyankf.com/sitemap.xml",
      });
    });

    // @scenario specs/behaviours/static-filterable-routes.feature: Crawlers receive discovery directives for every public route
    And("the sitemap lists every public portfolio route", () => {
      expect(crawlerSitemap).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ url: "https://wahidyankf.com" }),
          expect.objectContaining({ url: "https://wahidyankf.com/cv" }),
          expect.objectContaining({
            url: "https://wahidyankf.com/personal-projects",
          }),
        ]),
      );
    });
  });
});
