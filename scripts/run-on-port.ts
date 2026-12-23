// Starts a local server on the port WAHIDYANKF_WWW_PORT names, so that a generic PORT variable never moves this site.
// Usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]. The resolved port is appended as the last
// argument, so the package scripts pass the flag that takes it, such as "--port" or "--listen".
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolvePort } from "../src/features/env/core/port.ts";

type Env = Readonly<Record<string, string | undefined>>;

/** The part of a started child process this command reads and signals. */
export interface SpawnedProcess {
  kill(signal: NodeJS.Signals): unknown;
  on(event: "error", listener: (error: Error) => void): unknown;
  on(event: "exit", listener: (code: number | null, signal: NodeJS.Signals | null) => void): unknown;
}

/** The host primitives the command needs. The shell passes the real ones; tests pass fakes. */
export interface RunOnPortSystem {
  readonly env: Env;
  readonly spawn: (command: string, args: string[], options: { stdio: "inherit"; env: Env }) => SpawnedProcess;
  readonly signals: { on(signal: "SIGINT" | "SIGTERM", listener: () => void): unknown };
  readonly stderr: (line: string) => void;
}

/** Starts the command with the resolved port last, and resolves with the exit code the server should end with. */
export async function runOnPort(args: readonly string[], system: RunOnPortSystem): Promise<number> {
  const [fallbackText, command, ...rest] = args;
  const fallback = Number(fallbackText);
  if (command === undefined || !Number.isInteger(fallback)) {
    system.stderr("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
    return Promise.resolve(2);
  }

  const port = resolvePort(system.env, fallback);
  return new Promise<number>((done) => {
    const child = system.spawn(command, [...rest, String(port)], { stdio: "inherit", env: system.env });
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      system.signals.on(signal, () => child.kill(signal));
    }
    child.on("error", (error) => {
      system.stderr(`run-on-port: cannot start ${command}: ${error.message}`);
      done(2);
    });
    child.on("exit", (code, signal) => {
      done(code ?? (signal === null ? 0 : 1));
    });
  });
}

// The command runs only when this file is the entry point, so a test can import the module without starting a server.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await runOnPort(process.argv.slice(2), {
    env: process.env,
    spawn,
    signals: process,
    stderr: console.error,
  });
}
