// The gate runner's adapters: how a Ports object (scripts/gates/cli.ts) reads files, lists directories, asks Git for a
// commit, and starts commands. Every host primitive arrives through GateSystem, so the adapters run against fakes in
// tests and against the real process, filesystem, and Git only through scripts/gate.ts.

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import type { Ports } from "./cli.ts";

type Env = Readonly<Record<string, string | undefined>>;
type Registry = Awaited<ReturnType<Ports["loadRegistry"]>>;

/** One directory entry, as the runner reads it. */
export interface DirectoryEntry {
  readonly name: string;
  isFile(): boolean;
}

/** The part of a started child process the runner reads: its start failure and its exit code. */
export interface SpawnedChild {
  on(event: "error", listener: (error: Error) => void): unknown;
  on(event: "close", listener: (code: number | null) => void): unknown;
}

/** The host primitives the runner needs. scripts/gate.ts passes the real ones; tests pass fakes. */
export interface GateSystem {
  readonly env: Env;
  readonly importModule: (url: string) => Promise<{ readonly registry: Registry }>;
  readonly readFile: (path: string, encoding: "utf8") => Promise<string>;
  readonly readdir: (path: string, options: { withFileTypes: true }) => Promise<DirectoryEntry[]>;
  readonly readFileSync: (fd: number, encoding: "utf8") => string;
  readonly execFileSync: (
    file: string,
    args: string[],
    options: { encoding: "utf8"; stdio: ["ignore", "pipe", "ignore"] },
  ) => string;
  readonly spawn: (
    command: string,
    args: string[],
    options: { stdio: ["ignore", "inherit", "inherit"]; env: Record<string, string> },
  ) => SpawnedChild;
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

const defaultRegistry = new URL("registry.ts", import.meta.url).href;

// A child process receives only the variables that have a value; an unset one is dropped, not passed as "undefined".
const definedOnly = (env: Env): Record<string, string> =>
  Object.fromEntries(Object.entries(env).filter((pair): pair is [string, string] => pair[1] !== undefined));

export function createPorts(system: GateSystem): Ports {
  return {
    env: system.env,
    loadRegistry: async (file) => {
      const url = file === undefined ? defaultRegistry : pathToFileURL(resolve(file)).href;
      return (await system.importModule(url)).registry;
    },
    readText: async (path) => system.readFile(path, "utf8"),
    listFiles: async (dir) => {
      try {
        const entries = await system.readdir(dir, { withFileTypes: true });
        return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
      } catch (error) {
        // A directory the gate names but the checkout lacks lists as empty; any other failure is the caller's to see.
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          return [];
        }
        throw error;
      }
    },
    readStdin: async () => system.readFileSync(0, "utf8"),
    resolveCommit: async (ref) => {
      try {
        return system
          .execFileSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
          })
          .trim();
      } catch {
        // Git rejects a ref it does not know; the caller decides what an unknown ref means.
        return undefined;
      }
    },
    spawn: async (argv, env) =>
      new Promise<number>((done) => {
        const child = system.spawn(argv[0], argv.slice(1), {
          stdio: ["ignore", "inherit", "inherit"],
          env: definedOnly(env),
        });
        child.on("error", (error) => {
          system.stderr(`gate: cannot start ${argv[0]}: ${error.message}`);
          done(2);
        });
        child.on("close", (code) => {
          done(code ?? 2);
        });
      }),
    out: system.stdout,
    err: system.stderr,
  };
}
