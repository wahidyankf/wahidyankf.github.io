// The gate runner's shell: the one module that hands the real process, filesystem, and Git to scripts/gates/. Every
// decision lives in scripts/gates/, behind the ports createPorts builds from these primitives.
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { main } from "./gates/cli.ts";
import type { Registry } from "./gates/registry.ts";
import { createPorts } from "./gates/ports.ts";
import type { GateSystem, SpawnedChild } from "./gates/ports.ts";

// The first argument after the script name in process.argv.
const ARGV_START = 2;

// A module the gate loads must export a registry; anything else is refused rather than trusted.
function isRegistryModule(value: unknown): value is { readonly registry: Registry } {
  return typeof value === "object" && value !== null && "registry" in value;
}

/**
 * @param {(url: string) => Promise<unknown>} load - Loads a module by its URL.
 * @returns {GateSystem["importModule"]} The gate's module loader, which refuses a module without a registry.
 */
export function adaptImportModule(load: (url: string) => Promise<unknown>): GateSystem["importModule"] {
  return async (url) => {
    const loaded = await load(url);
    if (!isRegistryModule(loaded)) {
      throw new Error(`${url} does not export a registry`);
    }
    return loaded;
  };
}

/**
 * @param {(file: string, args: readonly string[], options: Readonly<{ encoding: "utf8"; stdio: readonly ("ignore" | "pipe")[] }>) => string} run - The synchronous child-process reader.
 * @returns {GateSystem["execFileSync"]} The gate's reader, which passes a copy of each argument list.
 */
export function adaptExecFileSync(
  run: (
    file: string,
    args: readonly string[],
    options: Readonly<{ encoding: "utf-8"; stdio: readonly ("ignore" | "pipe")[] }>,
  ) => string,
): GateSystem["execFileSync"] {
  return (file, args, options) => run(file, [...args], { encoding: options.encoding, stdio: [...options.stdio] });
}

/**
 * @param {(command: string, args: readonly string[], options: Readonly<{ stdio: readonly ("ignore" | "inherit")[]; env: Readonly<Record<string, string>> }>) => SpawnedChild} start - Starts a child process.
 * @returns {GateSystem["spawn"]} The gate's starter, which passes copies of the argument list and the environment.
 */
export function adaptSpawn(
  start: (
    command: string,
    args: readonly string[],
    options: Readonly<{ stdio: readonly ("ignore" | "inherit")[]; env: Readonly<Record<string, string>> }>,
  ) => SpawnedChild,
): GateSystem["spawn"] {
  return (command, args, options) => start(command, [...args], { env: { ...options.env }, stdio: [...options.stdio] });
}

export const system: GateSystem = {
  env: process.env,
  execFileSync: adaptExecFileSync((file, args, options) =>
    execFileSync(file, [...args], { encoding: options.encoding, stdio: [...options.stdio] }),
  ),
  importModule: adaptImportModule(async (url) => {
    const loaded: unknown = await import(url);
    return loaded;
  }),
  readFile,
  readFileSync,
  readdir,
  spawn: adaptSpawn((command, args, options) =>
    spawn(command, [...args], { env: { ...options.env }, stdio: [...options.stdio] }),
  ),
  stderr: console.error,
  stdout: console.log,
};

// The gate runs only when this file is the entry point, so a test can import the module without starting a gate.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(ARGV_START), createPorts(system));
}
