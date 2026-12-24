// @vitest-environment node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

const copyFileSync = vi.hoisted(() =>
  vi.fn<(_from: string, _to: string) => void>((_from: string, _to: string): void => undefined),
);

vi.mock("node:fs", () => ({ copyFileSync }));

const SCRIPT = fileURLToPath(new URL("copy-404.mjs", import.meta.url));
const APP_ROOT = fileURLToPath(new URL("..", import.meta.url));

describe("copy-404 entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copies the prerendered not-found page to the fallback filename under the repository root", async () => {
    const log = vi.spyOn(console, "log").mockImplementation((): void => undefined);
    await runScriptAsEntryPoint(SCRIPT, []);
    expect(copyFileSync).toHaveBeenCalledWith(
      path.resolve(APP_ROOT, ".output/public/404/index.html"),
      path.resolve(APP_ROOT, ".output/public/404.html"),
    );
    expect(log).toHaveBeenCalledWith("Copied the prerendered not-found page to 404.html.");
  });
});
