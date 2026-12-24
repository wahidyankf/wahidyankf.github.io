import { describe, expect, it, vi } from "vitest";
import { loadTierEnv } from "./tier-env";

// The dotenv reader is the one real-system adapter the tier loader calls. The test replaces it so that no file is read.
interface DotenvConfigOptions {
  readonly override: boolean;
  readonly path: string;
  readonly processEnv: Readonly<Record<string, string>>;
}

const dotenvConfig = vi.hoisted(() =>
  vi.fn<(_options: DotenvConfigOptions) => void>((_options: DotenvConfigOptions): void => undefined),
);

vi.mock("dotenv", () => ({ default: { config: dotenvConfig } }));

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

  it("reads the tier file through dotenv without overriding the process environment", () => {
    dotenvConfig.mockImplementationOnce((options) => {
      Object.assign(options.processEnv, { ALREADY: "file-value", FROM_FILE: "file-only" });
    });
    const loaded = loadTierEnv({
      appDir: "/app",
      env: { ALREADY: "process-value", APP_ENV: "stag" },
      fileExists: () => false,
    });
    const options = dotenvConfig.mock.lastCall?.[0];
    expect(options).toEqual({
      override: false,
      path: "/app/.env.stag",
      processEnv: { ALREADY: "file-value", FROM_FILE: "file-only" },
    });
    expect(loaded).toEqual({ FROM_FILE: "file-only" });
  });

  it("selects the local tier file when APP_ENV is unset and returns nothing the file does not define", () => {
    const loaded = loadTierEnv({ appDir: "/app", env: {}, fileExists: () => false });
    expect(dotenvConfig.mock.lastCall?.[0]).toEqual({ override: false, path: "/app/.env.local", processEnv: {} });
    expect(loaded).toEqual({});
  });
});
