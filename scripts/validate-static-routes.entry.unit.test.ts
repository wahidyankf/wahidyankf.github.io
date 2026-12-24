// @vitest-environment node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

// The build output is replaced by an empty directory, so the test reads no real build.
const existsSync = vi.hoisted(() => vi.fn<(_path: string) => boolean>((_path: string): boolean => false));
const readFileSync = vi.hoisted(() =>
  vi.fn<(_path: string, _encoding: string) => string>((_path: string, _encoding: string): string => ""),
);

vi.mock("node:fs", () => ({ existsSync, readFileSync }));

const SCRIPT = fileURLToPath(new URL("validate-static-routes.ts", import.meta.url));
const APP_ROOT = fileURLToPath(new URL("..", import.meta.url));
const FAILURE_EXIT = 1;

describe("validate-static-routes entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("checks the default build output under the repository root and exits with the failure status when it is missing", async () => {
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, []);
    expect(code).toBe(FAILURE_EXIT);
    expect(existsSync).toHaveBeenCalledWith(path.resolve(APP_ROOT, ".output/public", "index.html"));
    expect(err).toHaveBeenCalledWith(expect.stringContaining("index.html"));
  });
});
