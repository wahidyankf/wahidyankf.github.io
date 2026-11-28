// Validates a built static site: every public route must be written, and must render the content it is known by.
// Usage: tsx scripts/validate-static-routes.ts [build-output-directory]. The directory defaults to .output/public.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describeStaticRouteFailure, publicRoutes, validateStaticRoutes } from "./static-routes.ts";

const appRoot = resolve(import.meta.dirname, "..");
const publicDir = resolve(process.argv[2] ?? resolve(appRoot, ".output/public"));

const report = validateStaticRoutes({
  exists: (file) => existsSync(resolve(publicDir, file)),
  read: (file) => readFileSync(resolve(publicDir, file), "utf8"),
});

if (report.ok) {
  // This validator runs under `static-routes:validation`, and this line is its only report of what it checked. A
  // validator that passes silently cannot be told from one that examined nothing.
  console.log("Verified static build output for " + publicRoutes.map((route) => route.path).join(", ") + ".");
} else {
  console.error(describeStaticRouteFailure(report));
  process.exitCode = 1;
}
