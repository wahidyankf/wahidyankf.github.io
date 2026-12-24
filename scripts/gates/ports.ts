// The gate runner's adapters: how a Ports object (scripts/gates/cli.ts) reads files, lists directories, asks Git for a
// commit, and starts commands. Every host primitive arrives through GateSystem, so the adapters run against fakes in
// tests and against the real process, filesystem, and Git only through scripts/gate.ts.

import { pathToFileURL } from "node:url";
import path from "node:path";
import type { Ports } from "./cli.ts";

type Env = Readonly<Record<string, string | undefined>>;
type Registry = Awaited<ReturnType<Ports["loadRegistry"]>>;

// The exit status of a command the runner could not start, and of a child that ended without a code.
const SPAWN_FAILURE_EXIT = 2;

/** One directory entry, as the runner reads it. */
export interface DirectoryEntry {
  readonly name: string;
  readonly isFile: () => boolean;
}

/** The part of a started child process the runner reads: its start failure and its exit code. */
export interface SpawnedChild {
  readonly on: {
    (event: "error", listener: (error: Readonly<Error>) => void): unknown;
    (event: "close", listener: (code: number | null) => void): unknown;
  };
}

/** The host primitives the runner needs. scripts/gate.ts passes the real ones; tests pass fakes. */
export interface GateSystem {
  readonly env: Env;
  readonly importModule: (url: string) => Promise<{ readonly registry: Registry }>;
  readonly readFile: (path: string, encoding: "utf-8") => Promise<string>;
  readonly readdir: (path: string, options: { readonly withFileTypes: true }) => Promise<DirectoryEntry[]>;
  readonly readFileSync: (fd: number, encoding: "utf-8") => string;
  readonly execFileSync: (
    file: string,
    args: readonly string[],
    options: { readonly encoding: "utf-8"; readonly stdio: readonly ["ignore", "pipe", "ignore"] },
  ) => string;
  readonly spawn: (
    command: string,
    args: readonly string[],
    options: {
      readonly stdio: readonly ["ignore", "inherit", "inherit"];
      readonly env: Readonly<Record<string, string>>;
    },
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
    err: system.stderr,
    listFiles: async (dir) => {
      try {
        const entries = await system.readdir(dir, { withFileTypes: true });
        return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
      } catch (error) {
        // A directory the gate names but the checkout lacks lists as empty; any other failure is the caller's to see.
        if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
          return [];
        }
        throw error;
      }
    },
    loadRegistry: async (file) => {
      const url = file === undefined ? defaultRegistry : pathToFileURL(path.resolve(file)).href;
      const loaded = await system.importModule(url);
      return loaded.registry;
    },
    out: system.stdout,
    readStdin: async () => system.readFileSync(0, "utf-8"),
    readText: async (filePath) => system.readFile(filePath, "utf-8"),
    resolveCommit: async (ref) => {
      let commit: string | undefined;
      try {
        commit = system
          .execFileSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], {
            encoding: "utf-8",
            stdio: ["ignore", "pipe", "ignore"],
          })
          .trim();
      } catch {
        // Git rejects a ref it does not know; the caller decides what an unknown ref means.
      }
      return commit;
    },
    spawn: async (argv, env) => {
      const [program = "", ...args] = argv;
      return new Promise<number>((resolve) => {
        const child = system.spawn(program, args, {
          env: definedOnly(env),
          stdio: ["ignore", "inherit", "inherit"],
        });
        child.on("error", (error) => {
          system.stderr(`gate: cannot start ${program}: ${error.message}`);
          resolve(SPAWN_FAILURE_EXIT);
        });
        child.on("close", (code) => {
          resolve(code ?? SPAWN_FAILURE_EXIT);
        });
      });
    },
  };
}
