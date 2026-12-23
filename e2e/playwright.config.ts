import { createServer } from "node:net";
import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

// Pin the tier deterministically for e2e runs. `loadTierEnv` in
// src/features/env/core/tier-env.ts reads APP_ENV and falls back to "local"
// when it is unset, and "local" is the one tier whose stray-file guard is skipped — so an unset
// APP_ENV here would let Next.js auto-load a developer's real .env.local and hand the suite their
// own environment instead of test fixtures. The contract those two sentences describe is specified
// in specs/behaviours/tier-env-loading.feature.
process.env.APP_ENV = "test";

// The highest port number a TCP socket can bind.
const MAX_TCP_PORT = 65_535;

// Whether this run is a CI run, which changes the retries, the reporter, and the test-only checks.
const isCi = Boolean(process.env.CI);

async function allocateRunPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    server.close();
    throw new Error("Playwright could not allocate an isolated IPv4 port");
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
  return address.port;
}

const inheritedRunPort = process.env.WAHIDYANKF_WWW_E2E_RUN_PORT;
const isPlaywrightWorker = process.env.TEST_WORKER_INDEX !== undefined;
if (isPlaywrightWorker && (inheritedRunPort === undefined || !/^\d+$/u.test(inheritedRunPort))) {
  throw new Error("Playwright worker did not inherit its controller run port");
}
const e2ePort = isPlaywrightWorker ? Number(inheritedRunPort) : await allocateRunPort();
if (!Number.isInteger(e2ePort) || e2ePort < 1 || e2ePort > MAX_TCP_PORT) {
  throw new Error("Playwright received an invalid inherited E2E run port");
}
const e2eOrigin = `http://127.0.0.1:${e2ePort}`;
process.env.WAHIDYANKF_WWW_E2E_RUN_PORT = String(e2ePort);
process.env.WAHIDYANKF_WWW_PORT = String(e2ePort);

// One Playwright suite runs at two levels from the same step files. `integration` is the pull-request gate against the
// locally served export; `e2e` is the scheduled and main run. Each level generates into its own directory.
const testLevel = process.env.WAHIDYANKF_WWW_TEST_LEVEL ?? "e2e";
if (testLevel !== "integration" && testLevel !== "e2e") {
  throw new Error(`WAHIDYANKF_WWW_TEST_LEVEL must be "integration" or "e2e", not "${testLevel}"`);
}
// Local-only scenarios (e2e-exempt) have no browser steps; the integration level leaves them to Vitest.
const levelTags = testLevel === "integration" ? "not @integration-exempt and not @e2e-exempt" : "not @e2e-exempt";

const testDir = defineBddConfig({
  featuresRoot: "../specs/behaviours",
  steps: "./tests/steps/**/*.ts",
  tags: levelTags,
  outputDir: `.features-gen/${testLevel}`,
});

export default defineConfig({
  testDir,
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: 1,
  reporter: isCi ? [["list"], ["html"]] : "list",
  use: {
    baseURL: e2eOrigin,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  // The suite drives the static prerender (`vite build` writes
  // `.output/public`, and `pnpm run start` serves it) because there is no
  // application server to start for a fully static site. The port is
  // allocated per run and passed through the application's prefixed port
  // contract. This owned process builds before serving so the forced test
  // tier applies to the build as well as the server; an outer prerequisite
  // would start before this config can sanitize the tier.
  //
  // Never reuse an existing listener. A process already bound to this run's selected port is
  // unverified external state, so Playwright must fail closed instead of treating it as this run's
  // freshly built application.
  webServer: {
    command: "pnpm run build && pnpm run start",
    url: e2eOrigin,
    cwd: "..",
    reuseExistingServer: false,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
