// The behaviour-rules gate's shell. It reads the root's package.json and specs/behaviours through node:fs, runs the
// rules in scripts/gates/behaviour-rules.ts, and prints the result. Usage: tsx scripts/check-behaviour-rules.ts
// [--root <dir>]
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkBehaviourRules, loadCorpus } from "./gates/behaviour-rules.ts";
import type { Corpus, CorpusIO, DirEntry } from "./gates/behaviour-rules.ts";

const USAGE = "usage: check-behaviour-rules.ts [--root <dir>]";
const USAGE_EXIT = 2;
const ARGV_START = 2;
// The arguments that --root takes: the flag and its directory.
const ROOT_ARGS = 2;

/** The two reads the corpus makes. The entry point passes node:fs; tests pass fakes. */
export interface CorpusFileSystem {
  readonly readFile: (path: string, encoding: "utf-8") => Promise<string>;
  readonly readdir: (path: string, options: Readonly<{ withFileTypes: true }>) => Promise<readonly DirEntry[]>;
}

/**
 * Reads the corpus below a root, resolving every relative path against it.
 *
 * @param {string} root - The directory that the corpus paths are relative to.
 * @param {CorpusFileSystem} fileSystem - The reads that back the corpus.
 * @returns {CorpusIO} The corpus reads, rooted at the directory.
 */
export function corpusIoOver(root: string, fileSystem: CorpusFileSystem): CorpusIO {
  return {
    readText: async (file) => fileSystem.readFile(path.join(root, file), "utf-8"),
    readdir: async (dir) => fileSystem.readdir(path.join(root, dir), { withFileTypes: true }),
  };
}

// The root is the value after --root, or the current directory when no argument is given.
function rootArgument(args: readonly string[]): string | undefined {
  if (args.length === 0) {
    return ".";
  }
  return args.length === ROOT_ARGS && args[0] === "--root" && args[1] !== "" ? args[1] : undefined;
}

/**
 * Checks the root named after --root, or the current directory, and returns the exit code.
 *
 * @param {readonly string[]} args - The command-line arguments after the script name.
 * @param {CorpusFileSystem} fileSystem - The reads that back the corpus.
 * @param {(line: string) => void} out - Receives the success line.
 * @param {(line: string) => void} err - Receives each finding, and each usage or read error.
 * @returns {Promise<number>} The exit code: 0 when the rules hold, otherwise 1 or 2.
 */
export async function runCheckBehaviourRules(
  args: readonly string[],
  fileSystem: CorpusFileSystem,
  out: (line: string) => void,
  err: (line: string) => void,
): Promise<number> {
  const root = rootArgument(args);
  if (root === undefined) {
    err(USAGE);
    return USAGE_EXIT;
  }
  let corpus: Corpus;
  try {
    corpus = await loadCorpus(corpusIoOver(root, fileSystem));
  } catch (error) {
    err(`check-behaviour-rules: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const report = checkBehaviourRules(corpus);
  if (report.findings.length > 0) {
    for (const finding of report.findings) {
      err(finding);
    }
    return 1;
  }
  const { features, scenarios, proofs } = report;
  out(`behaviour rules: clean (features ${features}, scenarios ${scenarios}, alternative proofs ${proofs}).`);
  return 0;
}

// The rules run only when this file is the entry point, so a test can import it without reading a corpus.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await runCheckBehaviourRules(
    process.argv.slice(ARGV_START),
    { readFile, readdir },
    console.log,
    console.error,
  );
}
