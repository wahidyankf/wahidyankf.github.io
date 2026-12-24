// Hermetic unit tests (contract C21): new Date() with no arguments reads the real clock. Oxlint 1.89 has no rule for an
// argument count, so this check carries the rule that Biome's GritQL plugin carried. It reads tracked unit-level files
// only. It strips block comments from each line before it matches, and it skips lines that are only comment.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// The unit-level files, the same set the oxlint hermetic overrides name in .oxlintrc.json.
export const UNIT_LEVEL_GLOBS: readonly string[] = [
  "src/**/*.unit.test.ts",
  "src/**/*.unit.test.tsx",
  "scripts/**/*.unit.test.ts",
  "tests/bdd/**/*.ts",
  "tests/bdd/**/*.tsx",
  "src/test/**",
];

const CLOCK_READ = /\bnew\s+Date\s*\(\s*\)/u;
const COMMENT_LINE = /^(?:\/\/|\/\*|\*)/u;
const BLOCK_COMMENT = /\/\*.*?\*\//gu;
const DOUBLE_STAR_SLASH = "\u{0}";
const DOUBLE_STAR = "\u{1}";
export const MESSAGE = "Hermetic unit test: new Date() with no arguments reads the real clock. Pass a fixed time.";

/**
 * @param {string} glob - A path glob with ** and * segments.
 * @returns {RegExp} A regular expression that matches the whole path.
 */
export function globToRegExp(glob: string): RegExp {
  const escaped = glob
    .replaceAll(/[.+^$(){}|[\]\\]/gu, String.raw`\$&`)
    .replaceAll("**/", DOUBLE_STAR_SLASH)
    .replaceAll("**", DOUBLE_STAR)
    .replaceAll("*", "[^/]*")
    .replaceAll(DOUBLE_STAR_SLASH, "(?:.*/)?")
    .replaceAll(DOUBLE_STAR, ".*");
  return new RegExp(`^${escaped}$`, "u");
}

/**
 * @param {string} path - A tracked file path, relative to the repository root.
 * @returns {boolean} Whether the path is a unit-level file.
 */
export function isUnitLevel(path: string): boolean {
  return UNIT_LEVEL_GLOBS.some((glob) => globToRegExp(glob).test(path));
}

/**
 * @param {string} path - The file path, used in each finding.
 * @param {string} text - The file contents.
 * @returns {string[]} One finding per line that reads the real clock.
 */
export function clockReads(path: string, text: string): string[] {
  return text.split("\n").flatMap((line, index) => {
    const code = line.replaceAll(BLOCK_COMMENT, " ").trim();
    if (COMMENT_LINE.test(code) || !CLOCK_READ.test(code)) {
      return [];
    }
    return [`${path}:${index + 1}: ${MESSAGE}`];
  });
}

/**
 * @param {readonly string[]} files - The tracked file paths.
 * @param {(path: string) => string} read - Reads one file's contents.
 * @returns {string[]} The findings over the unit-level files.
 */
export function check(files: readonly string[], read: (path: string) => string): string[] {
  return files.filter((path) => isUnitLevel(path)).flatMap((path) => clockReads(path, read(path)));
}

/**
 * @param {() => readonly string[]} listTracked - Lists the tracked file paths.
 * @param {(path: string) => string} read - Reads one file's contents.
 * @returns {number} The exit status: 0 when no unit-level file reads the clock, otherwise 1.
 */
export function main(listTracked: () => readonly string[], read: (path: string) => string): number {
  const findings = check(listTracked(), read);
  for (const finding of findings) {
    console.error(finding);
  }
  return findings.length === 0 ? 0 : 1;
}

type TrackedLister = (file: string, args: readonly string[], options: { readonly encoding: "utf-8" }) => string;

// The tracked paths, from Git's NUL-separated listing. The runner is a parameter so a test can supply a listing.
export function listTrackedFiles(run: TrackedLister = execFileSync): string[] {
  const listing = run("git", ["ls-files", "-z"], { encoding: "utf-8" });
  return listing.split("\u{0}").filter((name) => name !== "");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(listTrackedFiles, (path) => readFileSync(path, "utf-8"));
}
