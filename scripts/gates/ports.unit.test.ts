import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { registry as realRegistry } from "./registry.ts";
import { createPorts } from "./ports.ts";
import type { GateSystem } from "./ports.ts";

// Every primitive is a fake: no test reads a file, starts a process, asks Git anything, or imports a real registry.
function fakeSystem(overrides: Partial<GateSystem> = {}): GateSystem & { child: EventEmitter } {
  const child = new EventEmitter();
  return {
    env: { KEPT: "1", DROPPED: undefined },
    importModule: vi.fn(async () => ({ registry: realRegistry })),
    readFile: vi.fn(async () => "file text"),
    readdir: vi.fn(async () => []),
    readFileSync: vi.fn(() => "stdin text"),
    execFileSync: vi.fn(() => "abc123\n"),
    spawn: vi.fn(() => child),
    stdout: vi.fn(),
    stderr: vi.fn(),
    child,
    ...overrides,
  };
}

const entry = (name: string, file: boolean) => ({ name, isFile: () => file });

describe("createPorts", () => {
  it("exposes the injected environment", () => {
    const system = fakeSystem();
    expect(createPorts(system).env).toBe(system.env);
  });

  it("reads a text file as UTF-8 through the injected reader", async () => {
    const system = fakeSystem();
    await expect(createPorts(system).readText("notes.md")).resolves.toBe("file text");
    expect(system.readFile).toHaveBeenCalledWith("notes.md", "utf8");
  });

  it("lists only the plain files in a directory", async () => {
    const system = fakeSystem({ readdir: vi.fn(async () => [entry("a.ts", true), entry("nested", false)]) });
    await expect(createPorts(system).listFiles("gates")).resolves.toEqual(["a.ts"]);
    expect(system.readdir).toHaveBeenCalledWith("gates", { withFileTypes: true });
  });

  it("lists nothing for a directory that does not exist", async () => {
    const missing = Object.assign(new Error("no such directory"), { code: "ENOENT" });
    const system = fakeSystem({
      readdir: vi.fn(async () => {
        throw missing;
      }),
    });
    await expect(createPorts(system).listFiles("absent")).resolves.toEqual([]);
  });

  it("rethrows any other directory failure", async () => {
    const denied = Object.assign(new Error("permission denied"), { code: "EACCES" });
    const system = fakeSystem({
      readdir: vi.fn(async () => {
        throw denied;
      }),
    });
    await expect(createPorts(system).listFiles("locked")).rejects.toThrow("permission denied");
  });

  it("reads standard input through the injected synchronous reader", async () => {
    const system = fakeSystem();
    await expect(createPorts(system).readStdin()).resolves.toBe("stdin text");
    expect(system.readFileSync).toHaveBeenCalledWith(0, "utf8");
  });

  it("resolves a ref to its full commit identifier", async () => {
    const system = fakeSystem();
    await expect(createPorts(system).resolveCommit("main")).resolves.toBe("abc123");
    expect(system.execFileSync).toHaveBeenCalledWith(
      "git",
      ["rev-parse", "--verify", "--quiet", "main^{commit}"],
      expect.objectContaining({ encoding: "utf8" }),
    );
  });

  it("resolves to undefined for a ref Git does not know", async () => {
    const system = fakeSystem({
      execFileSync: vi.fn(() => {
        throw new Error("fatal: Needed a single revision");
      }),
    });
    await expect(createPorts(system).resolveCommit("no-such-ref")).resolves.toBeUndefined();
  });

  it("runs a command with only its defined environment and resolves with the exit code", async () => {
    const system = fakeSystem();
    const pending = createPorts(system).spawn(["npm", "run", "lint"], system.env);
    expect(system.spawn).toHaveBeenCalledWith("npm", ["run", "lint"], {
      stdio: ["ignore", "inherit", "inherit"],
      env: { KEPT: "1" },
    });
    system.child.emit("close", 0);
    await expect(pending).resolves.toBe(0);
  });

  it("resolves 2 when a command exits without a code", async () => {
    const system = fakeSystem();
    const pending = createPorts(system).spawn(["tool"], {});
    system.child.emit("close", null);
    await expect(pending).resolves.toBe(2);
  });

  it("reports a command that cannot start and resolves 2", async () => {
    const system = fakeSystem();
    const pending = createPorts(system).spawn(["missing-tool"], {});
    system.child.emit("error", new Error("spawn missing-tool ENOENT"));
    await expect(pending).resolves.toBe(2);
    expect(system.stderr).toHaveBeenCalledWith("gate: cannot start missing-tool: spawn missing-tool ENOENT");
  });

  it("loads the default registry that sits beside this module", async () => {
    const system = fakeSystem();
    await expect(createPorts(system).loadRegistry(undefined)).resolves.toBe(realRegistry);
    expect(system.importModule).toHaveBeenCalledWith(expect.stringMatching(/\/gates\/registry\.ts$/u));
  });

  it("loads a named registry through its file URL", async () => {
    const system = fakeSystem();
    await createPorts(system).loadRegistry("fixtures/gates.ts");
    expect(system.importModule).toHaveBeenCalledWith(expect.stringMatching(/^file:\/\/.*\/fixtures\/gates\.ts$/u));
  });

  it("writes output and error lines to the injected writers", () => {
    const system = fakeSystem();
    const ports = createPorts(system);
    ports.out("passed");
    ports.err("failed");
    expect(system.stdout).toHaveBeenCalledWith("passed");
    expect(system.stderr).toHaveBeenCalledWith("failed");
  });
});
