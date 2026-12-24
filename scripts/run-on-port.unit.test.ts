import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { runOnPort } from "./run-on-port.ts";
import type { RunOnPortSystem } from "./run-on-port.ts";

const USAGE_EXIT = 2;
const START_FAILURE_EXIT = 2;
const CHILD_EXIT = 3;
const FIRST_CALL = 1;
const SECOND_CALL = 2;

// A line sink: a mock that records each line the runner writes.
const sink = (): ((line: string) => void) => vi.fn<(line: string) => void>();

// The fake child keeps its exit and error listeners, so a test fires them as the real child would.
class FakeChild {
  public readonly kill: Mock<(signal: NodeJS.Signals) => boolean> = vi.fn<(signal: NodeJS.Signals) => boolean>(
    () => true,
  );
  private exitListener: ((code: number | null, signal: NodeJS.Signals | null) => void) | undefined = undefined;
  private errorListener: ((error: Readonly<Error>) => void) | undefined = undefined;

  public on(event: "error", listener: (error: Readonly<Error>) => void): this;
  public on(event: "exit", listener: (code: number | null, signal: NodeJS.Signals | null) => void): this;
  public on(
    event: string,
    listener: ((error: Readonly<Error>) => void) & ((code: number | null, signal: NodeJS.Signals | null) => void),
  ): this {
    if (event === "error") {
      this.errorListener = listener;
    } else {
      this.exitListener = listener;
    }
    return this;
  }

  public fireExit(code: number | null, signal: NodeJS.Signals | null): void {
    this.exitListener?.(code, signal);
  }

  public fireError(error: Readonly<Error>): void {
    this.errorListener?.(error);
  }
}

// The signal source: each listener runs when its signal is fired.
// The signal source: each listener runs when its signal is fired.
function signalSource(): {
  readonly on: (signal: "SIGINT" | "SIGTERM", listener: () => void) => void;
  readonly fire: (signal: "SIGINT" | "SIGTERM") => void;
} {
  const listeners = new Map<string, (() => void)[]>();
  return {
    fire: (signal) => {
      for (const listener of listeners.get(signal) ?? []) {
        listener();
      }
    },
    on: (signal, listener) => {
      listeners.set(signal, [...(listeners.get(signal) ?? []), listener]);
    },
  };
}

// The child process and the signal source are fakes, so no test starts a server or sends a real signal.
function fakeSystem(env: Readonly<Record<string, string | undefined>> = {}): {
  system: RunOnPortSystem;
  child: FakeChild;
  signals: ReturnType<typeof signalSource>;
} {
  const child = new FakeChild();
  const signals = signalSource();
  const system: RunOnPortSystem = {
    env,
    signals,
    spawn: vi.fn<RunOnPortSystem["spawn"]>(() => child),
    stderr: sink(),
  };
  return { child, signals, system };
}

describe("runOnPort", () => {
  it("rejects a call that names no command, with exit code 2 and no child", async () => {
    const { system } = fakeSystem();
    await expect(runOnPort(["3000"], system)).resolves.toBe(USAGE_EXIT);
    expect(system.stderr).toHaveBeenCalledWith("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
    expect(system.spawn).not.toHaveBeenCalled();
  });

  it("rejects a fallback port that is not a whole number", async () => {
    const { system } = fakeSystem();
    await expect(runOnPort(["not-a-port", "serve"], system)).resolves.toBe(USAGE_EXIT);
    expect(system.spawn).not.toHaveBeenCalled();
  });

  it("starts the command with the port WAHIDYANKF_WWW_PORT names appended", async () => {
    const { system, child } = fakeSystem({ WAHIDYANKF_WWW_PORT: "4010" });
    const pending = runOnPort(["3000", "serve", ".output/public", "--listen"], system);
    expect(system.spawn).toHaveBeenCalledWith("serve", [".output/public", "--listen", "4010"], {
      env: { WAHIDYANKF_WWW_PORT: "4010" },
      stdio: "inherit",
    });
    child.fireExit(0, null);
    await expect(pending).resolves.toBe(0);
  });

  it("appends the fallback port when WAHIDYANKF_WWW_PORT is unset", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3201", "vite", "dev", "--port"], system);
    expect(system.spawn).toHaveBeenCalledWith("vite", ["dev", "--port", "3201"], expect.anything());
    child.fireExit(0, null);
    await expect(pending).resolves.toBe(0);
  });

  it("resolves with the exit code the child reports", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.fireExit(CHILD_EXIT, null);
    await expect(pending).resolves.toBe(CHILD_EXIT);
  });

  it("resolves 0 for a clean exit that reports no code", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.fireExit(null, null);
    await expect(pending).resolves.toBe(0);
  });

  it("resolves 1 when the child is ended by a signal", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    child.fireExit(null, "SIGKILL");
    await expect(pending).resolves.toBe(1);
  });

  it("forwards SIGINT and SIGTERM to the child", async () => {
    const { system, child, signals } = fakeSystem({});
    const pending = runOnPort(["3000", "tool"], system);
    signals.fire("SIGINT");
    signals.fire("SIGTERM");
    expect(child.kill).toHaveBeenNthCalledWith(FIRST_CALL, "SIGINT");
    expect(child.kill).toHaveBeenNthCalledWith(SECOND_CALL, "SIGTERM");
    child.fireExit(0, null);
    await expect(pending).resolves.toBe(0);
  });

  it("reports a command that cannot start and resolves 2", async () => {
    const { system, child } = fakeSystem({});
    const pending = runOnPort(["3000", "missing"], system);
    child.fireError(new Error("spawn missing ENOENT"));
    await expect(pending).resolves.toBe(START_FAILURE_EXIT);
    expect(system.stderr).toHaveBeenCalledWith("run-on-port: cannot start missing: spawn missing ENOENT");
  });
});
