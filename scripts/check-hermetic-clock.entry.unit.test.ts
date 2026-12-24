// @vitest-environment node
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";
import { MESSAGE } from "./check-hermetic-clock.ts";

// Git's NUL-separated listing of tracked files, and the contents of one file, are replaced so no repository is read.
const listing = vi.hoisted(() =>
  vi.fn<(_file: string, _args: readonly string[], _options: unknown) => string>(
    (_file: string, _args: readonly string[], _options: unknown): string => "",
  ),
);
const readFile = vi.hoisted(() =>
  vi.fn<(_path: string, _encoding: unknown) => string>((_path: string, _encoding: unknown): string => ""),
);

vi.mock("node:child_process", () => ({ execFileSync: listing }));
vi.mock("node:fs", () => ({ readFileSync: readFile }));

const SCRIPT = fileURLToPath(new URL("check-hermetic-clock.ts", import.meta.url));
const NUL = String.fromCodePoint(0);
// A unit-level clock read, joined from parts so this test file itself holds no literal read for the check to flag.
const CLOCK_READ = ["const now = new", "Date();"].join(" ");
const CLEAN_EXIT = 0;
const VIOLATION_EXIT = 1;

describe("check-hermetic-clock entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports each unit-level file that reads the real clock and exits with the failure status", async () => {
    listing.mockReturnValueOnce(["src/a.unit.test.ts", "README.md", ""].join(NUL));
    readFile.mockReturnValueOnce(CLOCK_READ);
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, []);
    expect(code).toBe(VIOLATION_EXIT);
    expect(readFile).toHaveBeenCalledWith("src/a.unit.test.ts", "utf-8");
    expect(err).toHaveBeenCalledWith(`src/a.unit.test.ts:1: ${MESSAGE}`);
  });

  it("exits cleanly when the unit-level file passes a fixed time", async () => {
    listing.mockReturnValueOnce(["src/a.unit.test.ts", ""].join(NUL));
    readFile.mockReturnValueOnce("const fixed = new Date(0);");
    const err = vi.spyOn(console, "error").mockImplementation((): void => undefined);
    const code = await runScriptAsEntryPoint(SCRIPT, []);
    expect(code).toBe(CLEAN_EXIT);
    expect(err).not.toHaveBeenCalled();
  });
});
