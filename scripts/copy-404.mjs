import { copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// GitHub Pages serves `404.html` for every unknown path, but the prerenderers
// write the not-found route as `404/index.html`. Copying the rendered
// document to the host's fallback filename keeps both addresses working: the
// `/404` URL serves the directory file, and every other unknown path serves
// the fallback copy with identical content.
/**
 * Copies the prerendered not-found page to the host's fallback filename.
 *
 * @param {string} appRoot - The repository root.
 * @param {(from: string, to: string) => void} [copy] - Copies one file to another.
 * @param {(line: string) => void} [log] - Receives the line that names the copy.
 */
export function copyNotFoundPage(appRoot, copy = copyFileSync, log = console.log) {
  const rendered = path.resolve(appRoot, ".output/public/404/index.html");
  copy(rendered, path.resolve(appRoot, ".output/public/404.html"));
  log("Copied the prerendered not-found page to 404.html.");
}

// The copy runs only when this file is the entry point, so a test can import the module without touching a build.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  copyNotFoundPage(fileURLToPath(new URL("..", import.meta.url)));
}
