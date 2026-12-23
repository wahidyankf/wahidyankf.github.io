// TanStack Start's prerender writes one directory per route into `.output/public` (see `vite.config.ts`). This is a user
// site served from the domain root, so every route resolves against `/` with no base path. The table below is the whole
// public surface: the three pages, the host's `404.html` fallback copy (see `scripts/copy-404.mjs`), and the two crawler
// documents. A prerender that silently dropped one of them would still exit zero, so the validator reads the output
// directory itself.

export interface PublicRoute {
  readonly path: string;
  readonly marker: string;
}

export const publicRoutes: readonly PublicRoute[] = [
  { path: "index.html", marker: "Welcome to My Portfolio" },
  { path: "cv/index.html", marker: "Curriculum Vitae" },
  { path: "personal-projects/index.html", marker: "Independent Projects" },
  { path: "404.html", marker: "404: This page could not be found." },
  { path: "robots.txt", marker: "Sitemap: https://wahidyankf.com/sitemap.xml" },
  { path: "sitemap.xml", marker: "https://wahidyankf.com/cv" },
];

/** What the validator reads from a build output. The CLI backs it with the filesystem; tests back it with fakes. */
export interface BuildOutput {
  readonly exists: (path: string) => boolean;
  readonly read: (path: string) => string;
}

export interface StaticRouteReport {
  readonly ok: boolean;
  /** Routes whose file the build did not write. */
  readonly missing: readonly string[];
  /** Routes whose file exists but does not carry the content the route must render. */
  readonly withoutContent: readonly string[];
}

/**
 * Checks every route against the build output and reports every problem in one pass, so a single run names each
 * missing file and each file rendered without its content. A missing file is reported as missing only.
 *
 * @param {BuildOutput} output - The build output to check.
 * @param {readonly PublicRoute[]} [routes] - The routes to check; the public routes by default.
 * @returns {StaticRouteReport} The problems that the check found.
 */
export function validateStaticRoutes(
  output: BuildOutput,
  routes: readonly PublicRoute[] = publicRoutes,
): StaticRouteReport {
  const missing = routes.filter((route) => !output.exists(route.path)).map((route) => route.path);
  const withoutContent = routes
    .filter((route) => !missing.includes(route.path) && !output.read(route.path).includes(route.marker))
    .map((route) => route.path);
  return { ok: missing.length === 0 && withoutContent.length === 0, missing, withoutContent };
}

/**
 * Names every problem in a failing report. A passing report has nothing to name and yields an empty string.
 *
 * @param {StaticRouteReport} report - The report to describe.
 * @returns {string} One line per kind of problem, or an empty string for a passing report.
 */
export function describeStaticRouteFailure(report: StaticRouteReport): string {
  const lines: string[] = [];
  if (report.missing.length > 0) {
    lines.push(`static build output is missing static route(s): ${report.missing.join(", ")}`);
  }
  if (report.withoutContent.length > 0) {
    lines.push(`static route(s) rendered without their expected content: ${report.withoutContent.join(", ")}`);
  }
  return lines.join("\n");
}
