// The gate runner's shell: the only module that touches the real process, filesystem, and Git. Every decision
// lives in scripts/gates/, behind the ports this file supplies.

import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { main, type Ports } from "./gates/cli.ts";

const defaultRegistry = new URL("./gates/registry.ts", import.meta.url).href;

const definedOnly = (env: Readonly<Record<string, string | undefined>>): Record<string, string> =>
  Object.fromEntries(Object.entries(env).filter((pair): pair is [string, string] => pair[1] !== undefined));

const ports: Ports = {
  env: process.env,
  loadRegistry: async (file) => {
    const module = await import(file === undefined ? defaultRegistry : pathToFileURL(resolve(file)).href);
    return module.registry;
  },
  readText: (path) => readFile(path, "utf8"),
  listFiles: async (dir) => {
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  },
  readStdin: async () => readFileSync(0, "utf8"),
  resolveCommit: async (ref) => {
    try {
      return execFileSync("git", ["rev-parse", "--verify", "--quiet", ref + "^{commit}"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      return undefined;
    }
  },
  spawn: (argv, env) =>
    new Promise<number>((done) => {
      const child = spawn(argv[0], argv.slice(1), { stdio: ["ignore", "inherit", "inherit"], env: definedOnly(env) });
      child.on("error", (error) => {
        console.error("gate: cannot start " + argv[0] + ": " + error.message);
        done(2);
      });
      child.on("close", (code) => done(code ?? 2));
    }),
  out: (line) => console.log(line),
  err: (line) => console.error(line),
};

process.exitCode = await main(process.argv.slice(2), ports);
