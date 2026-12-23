import { describe, expect, it } from "vitest";
import { loadTierEnv } from "./tier-env";

describe("loadTierEnv", () => {
  it("returns the values the tier file defines, leaving out the keys the process already sets", () => {
    const env = { ALREADY: "process-value", APP_ENV: "stag" };
    const loaded = loadTierEnv({
      appDir: "/app",
      env,
      fileExists: () => false,
      loadFile: () => ({ ALREADY: "file-value", FROM_FILE: "file-only" }),
    });
    expect(loaded).toEqual({ FROM_FILE: "file-only" });
  });

  it("reads the tier file at the path of the selected tier", () => {
    const loadedPaths: string[] = [];
    loadTierEnv({
      appDir: "/app",
      env: { APP_ENV: "stag" },
      fileExists: () => false,
      loadFile: (filePath) => {
        loadedPaths.push(filePath);
        return {};
      },
    });
    expect(loadedPaths).toEqual(["/app/.env.stag"]);
  });
});
