// @vitest-environment node
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

const SCRIPT = fileURLToPath(new URL("check-behaviour-rules.ts", import.meta.url));
const USAGE_EXIT = 2;

describe("check-behaviour-rules entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refuses an argument it does not take, prints its usage, and exits with the usage status", async () => {
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, ["--bogus"]);
    expect(code).toBe(USAGE_EXIT);
    expect(err).toHaveBeenCalledWith("usage: check-behaviour-rules.ts [--root <dir>]");
  });
});
