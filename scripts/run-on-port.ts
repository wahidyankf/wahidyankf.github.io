// Starts a local server on the port WAHIDYANKF_WWW_PORT names, so that a generic PORT variable never moves this site.
// Usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]. The resolved port is appended as the last
// argument, so the package scripts pass the flag that takes it, such as "--port" or "--listen".
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolvePort } from "@/features/env/core/port.ts";

type Env = Readonly<Record<string, string | undefined>>;

/** The part of a started child process this command reads and signals. */
export interface SpawnedProcess {
  readonly kill: (signal: NodeJS.Signals) => unknown;
  readonly on: {
    (event: "error", listener: (error: Readonly<Error>) => void): unknown;
    (event: "exit", listener: (code: number | null, signal: NodeJS.Signals | null) => void): unknown;
  };
}

/** The host primitives the command needs. The shell passes the real ones; tests pass fakes. */
export interface RunOnPortSystem {
  readonly env: Env;
  readonly spawn: (
    command: string,
    args: readonly string[],
    options: Readonly<{ stdio: "inherit"; env: Env }>,
  ) => SpawnedProcess;
  readonly signals: { readonly on: (signal: "SIGINT" | "SIGTERM", listener: () => void) => unknown };
  readonly stderr: (line: string) => void;
}

// The exit status of a usage error or of a command that cannot start.
const FAILURE_EXIT = 2;

// The first argument after the script name in process.argv.
const ARGV_START = 2;

// The first argument after the fallback port and the command, which the command itself receives.
const RUN_ARGS_START = 2;

/**
 * Starts the command with the resolved port last, and resolves with the exit code the server should end with.
 *
 * @param {readonly string[]} args - The fallback port, then the command and its arguments.
 * @param {Readonly<RunOnPortSystem>} system - The host primitives: the real ones, or fakes in tests.
 * @returns {Promise<number>} The exit code the server ends with.
 */
export async function runOnPort(args: readonly string[], system: Readonly<RunOnPortSystem>): Promise<number> {
  const fallback = Number(args.at(0));
  const command = args.at(1);
  const rest = args.slice(RUN_ARGS_START);
  if (command === undefined || !Number.isInteger(fallback)) {
    system.stderr("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
    return FAILURE_EXIT;
  }

  const port = resolvePort(system.env, fallback);
  return new Promise<number>((resolve) => {
    const child = system.spawn(command, [...rest, String(port)], { env: system.env, stdio: "inherit" });
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      system.signals.on(signal, () => {
        child.kill(signal);
      });
    }
    child.on("error", (error) => {
      system.stderr(`run-on-port: cannot start ${command}: ${error.message}`);
      resolve(FAILURE_EXIT);
    });
    child.on("exit", (code, signal) => {
      resolve(code ?? (signal === null ? 0 : 1));
    });
  });
}

// The command runs only when this file is the entry point, so a test can import the module without starting a server.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await runOnPort(process.argv.slice(ARGV_START), {
    env: process.env,
    signals: process,
    spawn,
    stderr: console.error,
  });
}
