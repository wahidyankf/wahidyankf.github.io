// Validates a built static site: every public route must be written, and must render the content it is known by.
// Usage: tsx scripts/validate-static-routes.ts [build-output-directory]. The directory defaults to .output/public.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describeStaticRouteFailure, publicRoutes, validateStaticRoutes } from "./static-routes.ts";

/** The filesystem reads the validator makes. The shell passes the real ones; tests pass fakes. */
export interface OutputFileSystem {
  readonly existsSync: (path: string) => boolean;
  readonly readFileSync: (path: string, encoding: "utf8") => string;
}

/** Validates the output directory named by the first argument, or by default under `appRoot`, and returns the exit code. */
export function runValidateStaticRoutes(
  args: readonly string[],
  appRoot: string,
  fileSystem: OutputFileSystem,
  out: (line: string) => void,
  err: (line: string) => void,
): number {
  const publicDir = resolve(args[0] ?? resolve(appRoot, ".output/public"));
  const report = validateStaticRoutes({
    exists: (file) => fileSystem.existsSync(resolve(publicDir, file)),
    read: (file) => fileSystem.readFileSync(resolve(publicDir, file), "utf8"),
  });

  if (report.ok) {
    // This validator runs under `static-routes:validation`, and this line is its only report of what it checked. A
    // validator that passes silently cannot be told from one that examined nothing.
    out(`Verified static build output for ${publicRoutes.map((route) => route.path).join(", ")}.`);
    return 0;
  }
  err(describeStaticRouteFailure(report));
  return 1;
}

// The validator runs only when this file is the entry point, so a test can import it without reading a build.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = runValidateStaticRoutes(
    process.argv.slice(2),
    fileURLToPath(new URL("..", import.meta.url)),
    { existsSync, readFileSync },
    console.log,
    console.error,
  );
}
