import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const routesDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/routes");

const routes = [
  { pathname: "/", source: "index.tsx" },
  { pathname: "/cv", source: "cv.tsx" },
  { pathname: "/personal-projects", source: "personal-projects.tsx" },
] as const;

const declaresSearchParams = /function\s+\w+\s*\(\s*{\s*searchParams\b/;
const awaitsSearchParams = /\bawait\s+searchParams\b/;

describe("static portfolio routes", () => {
  for (const route of routes) {
    it(`${route.pathname} neither declares nor awaits searchParams`, () => {
      const source = readFileSync(path.resolve(routesDirectory, route.source), "utf8");

      expect({
        declaresSearchParams: declaresSearchParams.test(source),
        awaitsSearchParams: awaitsSearchParams.test(source),
      }).toEqual({ declaresSearchParams: false, awaitsSearchParams: false });
    });
  }
});
