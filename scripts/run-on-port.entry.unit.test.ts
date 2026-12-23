// @vitest-environment node
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

const SCRIPT = fileURLToPath(new URL("run-on-port.ts", import.meta.url));
const FAILURE_EXIT = 2;

describe("run-on-port entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("prints usage and exits with the failure status when no command follows the fallback port", async () => {
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, ["3000"]);
    expect(code).toBe(FAILURE_EXIT);
    expect(err).toHaveBeenCalledWith("usage: tsx scripts/run-on-port.ts <fallback-port> <command> [args...]");
  });
});
