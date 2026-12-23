import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { describeStaticRouteFailure, publicRoutes, validateStaticRoutes } from "./static-routes.ts";
import type { BuildOutput } from "./static-routes.ts";

// A build output with its reads recorded; a read of a file it does not hold fails.
interface RecordedOutput extends BuildOutput {
  readonly read: Mock<(path: string) => string>;
}

// A build output over a map of relative paths to contents.
function buildOutput(files: Readonly<Record<string, string>>): RecordedOutput {
  const contents = new Map(Object.entries(files));
  return {
    exists: (path) => contents.has(path),
    read: vi.fn<(path: string) => string>((path) => {
      const text = contents.get(path);
      if (text === undefined) {
        throw new Error(`read of a missing file: ${path}`);
      }
      return text;
    }),
  };
}

const complete = (): Record<string, string> =>
  Object.fromEntries(publicRoutes.map((route) => [route.path, route.marker]));

describe("publicRoutes", () => {
  it("names the six public files the build must write", () => {
    expect(publicRoutes.map((route) => route.path)).toEqual([
      "index.html",
      "cv/index.html",
      "personal-projects/index.html",
      "404.html",
      "robots.txt",
      "sitemap.xml",
    ]);
  });
});

describe("validateStaticRoutes", () => {
  it("passes when every route exists and carries its marker", () => {
    expect(validateStaticRoutes(buildOutput(complete()))).toEqual({ ok: true, missing: [], withoutContent: [] });
  });

  it("reports a missing route without reading it", () => {
    const files = complete();
    delete files["robots.txt"];
    const output = buildOutput(files);
    const report = validateStaticRoutes(output);
    expect(report).toEqual({ ok: false, missing: ["robots.txt"], withoutContent: [] });
    expect(output.read).not.toHaveBeenCalledWith("robots.txt");
  });

  it("reports a file that exists without its marker", () => {
    const files = complete();
    files["sitemap.xml"] = "<urlset />";
    expect(validateStaticRoutes(buildOutput(files))).toEqual({
      ok: false,
      missing: [],
      withoutContent: ["sitemap.xml"],
    });
  });

  it("reports every problem in one pass", () => {
    const files = complete();
    delete files["404.html"];
    files["index.html"] = "";
    const report = validateStaticRoutes(buildOutput(files));
    expect(report.missing).toEqual(["404.html"]);
    expect(report.withoutContent).toEqual(["index.html"]);
    expect(report.ok).toBe(false);
  });

  it("checks a caller's own route table when one is given", () => {
    const routes = [{ path: "only.html", marker: "only" }];
    expect(validateStaticRoutes(buildOutput({ "only.html": "only" }), routes).ok).toBe(true);
  });
});

describe("describeStaticRouteFailure", () => {
  it("names nothing for a passing report", () => {
    expect(describeStaticRouteFailure({ ok: true, missing: [], withoutContent: [] })).toBe("");
  });

  it("names the missing routes and the routes without content on their own lines", () => {
    expect(describeStaticRouteFailure({ ok: false, missing: ["a.html"], withoutContent: ["b.html"] })).toBe(
      "static build output is missing static route(s): a.html\nstatic route(s) rendered without their expected content: b.html",
    );
  });
});
