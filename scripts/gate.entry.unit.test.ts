// @vitest-environment node
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

const SCRIPT = fileURLToPath(new URL("gate.ts", import.meta.url));
const ERROR_EXIT = 2;

describe("gate entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("prints the gate usage and exits with the usage status for a command it does not know", async () => {
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, ["bogus"]);
    expect(code).toBe(ERROR_EXIT);
    expect(err).toHaveBeenCalledWith(expect.stringMatching(/^gate: usage: gate\.ts run --surface/u));
  });
});
