// Starts a local server on the port WAHIDYANKF_WWW_PORT names, so that a generic PORT variable never moves this site.
// Usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]. The resolved port is appended as the last
// argument, so the package scripts pass the flag that takes it, such as "--port" or "--listen".
import { spawn } from "node:child_process";
import { resolvePort } from "../src/features/env/core/port.ts";

const [fallbackText, command, ...args] = process.argv.slice(2);
const fallback = Number(fallbackText);
if (command === undefined || !Number.isInteger(fallback)) {
  console.error("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
  process.exit(2);
}

const port = resolvePort(process.env, fallback);
const child = spawn(command, [...args, String(port)], { stdio: "inherit", env: process.env });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", (error) => {
  console.error("run-on-port: cannot start " + command + ": " + error.message);
  process.exitCode = 2;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === null ? 0 : 1);
});
