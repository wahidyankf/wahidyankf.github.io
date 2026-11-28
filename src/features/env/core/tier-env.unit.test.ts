import { beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => vi.fn());
vi.mock("dotenv", () => ({ default: { config } }));

import { loadTierEnv } from "./tier-env";

describe("loadTierEnv default file loader", () => {
  beforeEach(() => {
    config.mockReset();
  });

  it("loads the tier file through dotenv, never overriding a value the process already has", () => {
    const env: Record<string, string | undefined> = { APP_ENV: "stag" };
    loadTierEnv({ appDir: "/app", env, fileExists: () => false });
    expect(config).toHaveBeenCalledWith({ path: "/app/.env.stag", override: false, processEnv: env });
  });
});
