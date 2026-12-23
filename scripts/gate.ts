// The gate runner's shell: the one module that hands the real process, filesystem, and Git to scripts/gates/. Every
// decision lives in scripts/gates/, behind the ports createPorts builds from these primitives.

import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { main } from "./gates/cli.ts";
import { createPorts } from "./gates/ports.ts";
import type { GateSystem } from "./gates/ports.ts";

export const system: GateSystem = {
  env: process.env,
  importModule: async (url) => import(url),
  readFile,
  readdir,
  readFileSync,
  execFileSync,
  spawn,
  stdout: console.log,
  stderr: console.error,
};

// The gate runs only when this file is the entry point, so a test can import the module without starting a gate.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(2), createPorts(system));
}
