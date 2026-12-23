// Validates a built static site: every public route must be written, and must render the content it is known by.
// Usage: tsx scripts/validate-static-routes.ts [build-output-directory]. The directory defaults to .output/public.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describeStaticRouteFailure, publicRoutes, validateStaticRoutes } from "./static-routes.ts";

/** The filesystem reads the validator makes. The shell passes the real ones; tests pass fakes. */
export interface OutputFileSystem {
  readonly existsSync: (path: string) => boolean;
  readonly readFileSync: (path: string, encoding: "utf-8") => string;
}

/**
 * Validates the output directory named by the first argument, or by default under `appRoot`.
 *
 * @param {readonly string[]} args - The command-line arguments after the script name.
 * @param {string} appRoot - The repository root, which holds the default output directory.
 * @param {OutputFileSystem} fileSystem - The reads that the validator makes.
 * @param {(line: string) => void} out - Receives the line that reports what was checked.
 * @param {(line: string) => void} err - Receives the failure lines.
 * @returns {number} The exit code: 0 when every route is written and carries its content, otherwise 1.
 */
export function runValidateStaticRoutes(
  args: readonly string[],
  appRoot: string,
  fileSystem: OutputFileSystem,
  out: (line: string) => void,
  err: (line: string) => void,
): number {
  const publicDir = path.resolve(args.at(0) ?? path.resolve(appRoot, ".output/public"));
  const report = validateStaticRoutes({
    exists: (file) => fileSystem.existsSync(path.resolve(publicDir, file)),
    read: (file) => fileSystem.readFileSync(path.resolve(publicDir, file), "utf-8"),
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

// The first argument after the script name in process.argv.
const ARGV_START = 2;

// The validator runs only when this file is the entry point, so a test can import it without reading a build.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = runValidateStaticRoutes(
    process.argv.slice(ARGV_START),
    fileURLToPath(new URL("..", import.meta.url)),
    { existsSync, readFileSync },
    console.log,
    console.error,
  );
}
