import { describe, expect, it, vi } from "vitest";
import { system } from "./gate.ts";

// The child-process primitives behind the gate's real adapters are replaced, so these tests start no process.
const childProcess = vi.hoisted(() => ({
  execFileSync: vi.fn<(_file: string, _args: readonly string[], _options: unknown) => string>(
    (_file: string, _args: readonly string[], _options: unknown): string => "",
  ),
  spawn: vi.fn<(_command: string, _args: readonly string[], _options: unknown) => unknown>(
    (_command: string, _args: readonly string[], _options: unknown): unknown => undefined,
  ),
}));

vi.mock("node:child_process", () => ({ ...childProcess, default: childProcess }));

describe("gate runner system child processes", () => {
  it("reads a child's output synchronously with the arguments it was given", () => {
    childProcess.execFileSync.mockReturnValueOnce("abc123\n");
    const output = system.execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    expect(output).toBe("abc123\n");
    expect(childProcess.execFileSync).toHaveBeenCalledWith("git", ["rev-parse", "HEAD"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  });

  it("starts a child with the arguments, environment, and stdio it was given", () => {
    const child = { on: vi.fn<(event: string, listener: (...args: readonly never[]) => void) => unknown>() };
    childProcess.spawn.mockReturnValueOnce(child);
    const started = system.spawn("pnpm", ["run", "lint"], {
      env: { CI: "1" },
      stdio: ["ignore", "inherit", "inherit"],
    });
    expect(started).toBe(child);
    expect(childProcess.spawn).toHaveBeenCalledWith("pnpm", ["run", "lint"], {
      env: { CI: "1" },
      stdio: ["ignore", "inherit", "inherit"],
    });
  });
});
