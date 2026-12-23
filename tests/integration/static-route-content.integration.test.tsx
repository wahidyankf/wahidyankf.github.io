import { readFileSync } from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Route as IndexRoute } from "@/routes/index";
import { Route as CvRoute } from "@/routes/cv";
import { Route as ProjectsRoute } from "@/routes/personal-projects";

const routesDirectory = path.resolve(import.meta.dirname, "../../src/routes");

/**
 * Every route file in this directory exports its page through `component`,
 * which is what the assertions below render. The helper fails loudly when a
 * route forgets it, instead of rendering `undefined` into a confusing React
 * error.
 *
 * @param {T | undefined} component - The page component the route exports.
 * @param {string} pathname - The route path, named in the error when it has no component.
 * @returns {T} The page component.
 */
function mustComponent<T extends ComponentType>(component: T | undefined, pathname: string): T {
  if (!component) {
    throw new Error(`Route ${pathname} exports no component.`);
  }
  return component;
}

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    useRouter: () => ({ history: { push: vi.fn(), replace: vi.fn() } }),
    Link: ({ to, children }: { readonly to: string; readonly children: string }) => <a href={to}>{children}</a>,
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => <nav aria-label="Primary navigation" />,
}));

vi.mock("@/features/ui/shell", () => ({
  SearchComponent: ({ placeholder }: Readonly<{ placeholder: string }>) => <input placeholder={placeholder} readOnly />,
  HighlightText: ({ text }: Readonly<{ text: string }>) => <>{text}</>,
}));

const routes = [
  {
    pathname: "/",
    source: "index.tsx",
    contentSource: "../features/home/shell/home-content.tsx",
    Component: mustComponent(IndexRoute.options.component, "/"),
    visibleContent: "Welcome to My Portfolio",
  },
  {
    pathname: "/cv",
    source: "cv.tsx",
    contentSource: "../features/cv/shell/cv-content.tsx",
    Component: mustComponent(CvRoute.options.component, "/cv"),
    visibleContent: "Curriculum Vitae",
  },
  {
    pathname: "/personal-projects",
    source: "personal-projects.tsx",
    contentSource: "../features/personal-projects/shell/personal-projects-content.tsx",
    Component: mustComponent(ProjectsRoute.options.component, "/personal-projects"),
    visibleContent: "Independent Projects",
  },
];

describe("static portfolio route content", () => {
  for (const route of routes) {
    it(`${route.pathname} renders visible content before browser query seeding`, () => {
      const source = readFileSync(path.resolve(routesDirectory, route.source), "utf8");
      const contentSource = readFileSync(path.resolve(routesDirectory, route.contentSource), "utf8");

      expect(source).not.toContain("Suspense");
      expect(contentSource).not.toContain("useSearchParams");
      expect(renderToStaticMarkup(<route.Component />)).toContain(route.visibleContent);
    });
  }
});
