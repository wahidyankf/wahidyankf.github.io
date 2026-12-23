import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { runOnPort } from "./run-on-port.ts";
import type { RunOnPortSystem } from "./run-on-port.ts";

// The child process and the signal source are fakes, so no test starts a server or sends a real signal.
function fakeSystem(env: Record<string, string | undefined> = {}) {
  const child = Object.assign(new EventEmitter(), { kill: vi.fn(() => true) });
  const signals = new EventEmitter();
  const system: RunOnPortSystem = {
    env,
    spawn: vi.fn(() => child),
    signals,
    stderr: vi.fn(),
  };
  return { system, child, signals };
}

describe("runOnPort", () => {
  it("rejects a call that names no command, with exit code 2 and no child", async () => {
    const { system } = fakeSystem();
    await expect(runOnPort(["3000"], system)).resolves.toBe(2);
    expect(system.stderr).toHaveBeenCalledWith("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
    expect(system.spawn).not.toHaveBeenCalled();
  });

  it("rejects a fallback port that is not a whole number", async () => {
    const { system } = fakeSystem();
    await expect(runOnPort(["not-a-port", "serve"], system)).resolves.toBe(2);
    expect(system.spawn).not.toHaveBeenCalled();
  });

  it("starts the command with the port WAHIDYANKF_WWW_PORT names appended", () => {
    const { system } = fakeSystem({ WAHIDYANKF_WWW_PORT: "4010" });
    void runOnPort(["3000", "serve", ".output/public", "--listen"], system);
    expect(system.spawn).toHaveBeenCalledWith("serve", [".output/public", "--listen", "4010"], {
      stdio: "inherit",
      env: { WAHIDYANKF_WWW_PORT: "4010" },
    });
  });

  it("appends the fallback port when WAHIDYANKF_WWW_PORT is unset", () => {
    const { system } = fakeSystem({});
    void runOnPort(["3201", "vite", "dev", "--port"], system);
    expect(system.spawn).toHaveBeenCalledWith("vite", ["dev", "--port", "3201"], expect.anything());
  });

  it("resolves with the exit code the child reports", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.emit("exit", 3, null);
    await expect(pending).resolves.toBe(3);
  });

  it("resolves 0 for a clean exit that reports no code", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.emit("exit", null, null);
    await expect(pending).resolves.toBe(0);
  });

  it("resolves 1 when the child is ended by a signal", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.emit("exit", null, "SIGKILL");
    await expect(pending).resolves.toBe(1);
  });

  it("forwards SIGINT and SIGTERM to the child", () => {
    const { system, child, signals } = fakeSystem({});
    void runOnPort(["3000", "tool"], system);
    signals.emit("SIGINT");
    signals.emit("SIGTERM");
    expect(child.kill).toHaveBeenNthCalledWith(1, "SIGINT");
    expect(child.kill).toHaveBeenNthCalledWith(2, "SIGTERM");
  });

  it("reports a command that cannot start and resolves 2", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "missing"], system);
    child.emit("error", new Error("spawn missing ENOENT"));
    await expect(pending).resolves.toBe(2);
    expect(system.stderr).toHaveBeenCalledWith("run-on-port: cannot start missing: spawn missing ENOENT");
  });
});
