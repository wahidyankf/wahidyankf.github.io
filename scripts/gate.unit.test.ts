import { describe, expect, it, vi } from "vitest";
import { adaptExecFileSync, adaptImportModule, adaptSpawn, system } from "./gate.ts";

describe("gate runner shell", () => {
  it("loads a registry through the module loader it was given", async () => {
    const { registry } = await system.importModule("./gates/registry.ts");
    expect(registry.surfaces).toContain("pull-request");
  });

  it("writes gate output and errors to the console", () => {
    expect(system.stdout).toBe(console.log);
    expect(system.stderr).toBe(console.error);
  });

  it("refuses a module that exports no registry", async () => {
    const load = adaptImportModule(async () => ({ other: 1 }));
    await expect(load("file:///x.ts")).rejects.toThrow("does not export a registry");
  });

  it("passes a registry module through unchanged", async () => {
    const registry = { surfaces: [] };
    const load = adaptImportModule(async () => ({ registry }));
    await expect(load("file:///x.ts")).resolves.toEqual({ registry });
  });

  it("passes copies of the arguments to the synchronous reader", () => {
    const run = vi.fn<
      (
        _file: string,
        _args: readonly string[],
        _options: Readonly<{ encoding: "utf-8"; stdio: readonly ("ignore" | "pipe")[] }>,
      ) => string
    >(
      (
        _file: string,
        _args: readonly string[],
        _options: Readonly<{ encoding: "utf-8"; stdio: readonly ("ignore" | "pipe")[] }>,
      ) => "out",
    );
    const readText = adaptExecFileSync(run);
    expect(readText("git", ["rev-parse"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] })).toBe("out");
    expect(run).toHaveBeenCalledWith("git", ["rev-parse"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] });
  });

  it("starts a child with copies of the arguments and the environment", () => {
    const child = { on: vi.fn<(event: string, listener: (...args: readonly never[]) => void) => unknown>() };
    const start = vi.fn<
      (
        _command: string,
        _args: readonly string[],
        _options: Readonly<{ stdio: readonly ("ignore" | "inherit")[]; env: Readonly<Record<string, string>> }>,
      ) => typeof child
    >(
      (
        _command: string,
        _args: readonly string[],
        _options: Readonly<{ stdio: readonly ("ignore" | "inherit")[]; env: Readonly<Record<string, string>> }>,
      ) => child,
    );
    const launch = adaptSpawn(start);
    expect(launch("node", ["x"], { env: { A: "1" }, stdio: ["ignore", "inherit", "inherit"] })).toBe(child);
    expect(start).toHaveBeenCalledWith("node", ["x"], { env: { A: "1" }, stdio: ["ignore", "inherit", "inherit"] });
  });
});
