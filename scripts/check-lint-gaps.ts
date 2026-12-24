// Two Biome rules that oxlint 1.89 has no rule for; the lint script runs this check so the gate still holds them.
// noSvgWithoutTitle: an svg that a screen reader reads needs a <title> child; one hidden from assistive technology
// with aria-hidden needs none. noExportsInTest: a test file exports nothing. The check reads tracked files with regular
// expressions, so it runs with no build. It does not parse JSX or TypeScript: an attribute value that holds a ">" can
// hide an svg from it, and no such attribute is in src today.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const NUL = String.fromCodePoint(0);
const SVG_OPEN = /<svg\b(?<attributes>[^>]*)>/gu;
const TITLE_CHILD = /<title[\s>]/u;
const HIDDEN = /aria-hidden=(?:"true"|\{true\})/u;
const COMPONENT_FILE = /^src\/.*\.(?:tsx|jsx)$/u;
const TEST_FILE = /\.(?:test|spec)\.(?:ts|tsx|mjs)$/u;
const EXPORT_LINE = /^export\s/mu;
export const SVG_MESSAGE =
  'svg has no <title> child and is not aria-hidden. Add a <title>, or aria-hidden="true" for a decorative icon.';
export const EXPORT_MESSAGE = "test file exports a binding. Move the helper into a module that is not a test.";

// The text of an svg element's children, up to its closing tag, or to the end of the file when it never closes.
function svgBody(text: string, start: number): string {
  const close = text.indexOf("</svg>", start);
  return text.slice(start, close === -1 ? text.length : close);
}

// The one-based line that holds a character index.
function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

/**
 * @param {string} path - The file path, used in each finding.
 * @param {string} text - The file contents.
 * @returns {string[]} One finding per svg element that has neither a title nor aria-hidden.
 */
export function svgTitleFindings(path: string, text: string): string[] {
  return [...text.matchAll(SVG_OPEN)].flatMap((match) => {
    const attributes = match.groups?.attributes ?? "";
    const selfClosing = attributes.trimEnd().endsWith("/");
    const body = selfClosing ? "" : svgBody(text, match.index + match[0].length);
    if (HIDDEN.test(attributes) || TITLE_CHILD.test(body)) {
      return [];
    }
    return [`${path}:${lineOf(text, match.index)}: ${SVG_MESSAGE}`];
  });
}

/**
 * @param {string} path - The file path, used in the finding.
 * @param {string} text - The file contents.
 * @returns {string[]} One finding for the first exported line of a test file.
 */
export function exportFindings(path: string, text: string): string[] {
  const match = EXPORT_LINE.exec(text);
  if (match === null) {
    return [];
  }
  return [`${path}:${lineOf(text, match.index)}: ${EXPORT_MESSAGE}`];
}

/**
 * @param {readonly string[]} files - The tracked file paths.
 * @param {(path: string) => string} read - Reads one file's contents.
 * @returns {string[]} The findings over the tracked files.
 */
export function check(files: readonly string[], read: (path: string) => string): string[] {
  return files.flatMap((path) => {
    if (COMPONENT_FILE.test(path)) {
      return svgTitleFindings(path, read(path));
    }
    if (TEST_FILE.test(path)) {
      return exportFindings(path, read(path));
    }
    return [];
  });
}

/**
 * @param {() => readonly string[]} listTracked - Lists the tracked file paths.
 * @param {(path: string) => string} read - Reads one file's contents.
 * @returns {number} The exit status: 0 when no finding is reported, otherwise 1.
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
  return listing.split(NUL).filter((name) => name !== "");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(listTrackedFiles, (path) => readFileSync(path, "utf-8"));
}
