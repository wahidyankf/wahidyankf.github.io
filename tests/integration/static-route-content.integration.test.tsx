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
    Link: ({ to, children }: { readonly to: string; readonly children: string }) => <a href={to}>{children}</a>,
    useRouter: () => ({ history: { push: vi.fn<(path: string) => void>(), replace: vi.fn<(path: string) => void>() } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => <nav aria-label="Primary navigation" />,
}));

vi.mock("@/features/ui/shell", () => ({
  HighlightText: ({ text }: Readonly<{ text: string }>) => text,
  SearchComponent: ({ placeholder }: Readonly<{ placeholder: string }>) => <input placeholder={placeholder} readOnly />,
}));

const routes = [
  {
    Component: mustComponent(IndexRoute.options.component, "/"),
    contentSource: "../features/home/shell/home-content.tsx",
    pathname: "/",
    source: "index.tsx",
    visibleContent: "Welcome to My Portfolio",
  },
  {
    Component: mustComponent(CvRoute.options.component, "/cv"),
    contentSource: "../features/cv/shell/cv-content.tsx",
    pathname: "/cv",
    source: "cv.tsx",
    visibleContent: "Curriculum Vitae",
  },
  {
    Component: mustComponent(ProjectsRoute.options.component, "/personal-projects"),
    contentSource: "../features/personal-projects/shell/personal-projects-content.tsx",
    pathname: "/personal-projects",
    source: "personal-projects.tsx",
    visibleContent: "Independent Projects",
  },
];

describe("static portfolio route content", () => {
  it.each(routes)("$pathname renders visible content before browser query seeding", (route) => {
    const source = readFileSync(path.resolve(routesDirectory, route.source), "utf-8");
    const contentSource = readFileSync(path.resolve(routesDirectory, route.contentSource), "utf-8");

    expect(source).not.toContain("Suspense");
    expect(contentSource).not.toContain("useSearchParams");
    expect(renderToStaticMarkup(<route.Component />)).toContain(route.visibleContent);
  });
});
