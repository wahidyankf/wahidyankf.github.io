import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";

const workspaceRoot = path.resolve(import.meta.dirname, "../..");
const tsx = path.join(workspaceRoot, "node_modules/.bin/tsx");
const runOnPort = path.join(workspaceRoot, "scripts/run-on-port.ts");
const localBinaries = path.join(workspaceRoot, "node_modules/.bin");
const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/configuration.feature"));

// How long the server gets to start answering, and how often the check asks again.
const START_DEADLINE_MS = 15_000;
const POLL_INTERVAL_MS = 100;

// A static server the feature started. Stopping it signals its process group and waits for its exit.
interface StaticServer {
  readonly stop: () => Promise<void>;
}

const tmpDirs: string[] = [];
const servers: StaticServer[] = [];

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (address === null || typeof address === "string") {
        reject(new Error("the probe did not receive a TCP port"));
        return;
      }
      probe.close(() => {
        resolve(address.port);
      });
    });
  });
}

async function answers(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`);
    await response.text();
    return response.ok;
  } catch {
    return false;
  }
}

async function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Asks again each poll interval until the server answers or the deadline passes.
async function waitUntilAnswers(port: number, deadline: number): Promise<boolean> {
  if (Date.now() >= deadline) {
    return false;
  }
  if (await answers(port)) {
    return true;
  }
  await pause(POLL_INTERVAL_MS);
  return waitUntilAnswers(port, deadline);
}

function makeSiteDirectory(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "configuration-"));
  tmpDirs.push(dir);
  mkdirSync(path.join(dir, ".output/public"), { recursive: true });
  writeFileSync(path.join(dir, ".output/public/index.html"), "<!doctype html>\n<title>Configuration</title>\n");
  return dir;
}

// The server runs in its own process group so that stopping it also stops the tsx, node, and serve processes beneath.
function startStaticServer(cwd: string, env: Readonly<NodeJS.ProcessEnv>): void {
  const server: ChildProcess = spawn(tsx, [runOnPort, "3000", "serve", ".output/public", "--listen"], {
    cwd,
    detached: true,
    env: {
      ...env,
      PATH: localBinaries + path.delimiter + (env.PATH ?? ""),
      TSX_TSCONFIG_PATH: path.join(workspaceRoot, "tsconfig.json"),
    },
    stdio: "ignore",
  });
  const exited = new Promise<void>((resolve) => {
    server.once("exit", () => {
      resolve();
    });
  });
  servers.push({
    stop: async () => {
      if (server.pid === undefined || server.exitCode !== null || server.signalCode !== null) {
        return;
      }
      process.kill(-server.pid, "SIGTERM");
      await exited;
    },
  });
}

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
  AfterEachScenario(async () => {
    await Promise.all(servers.splice(0).map(async (server) => server.stop()));
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  Scenario("The local server listens on the port named by WAHIDYANKF_WWW_PORT", ({ Given, When, Then, And }) => {
    let siteDir = "";
    let webPort = 0;
    let otherPort = 0;

    Given("WAHIDYANKF_WWW_PORT names one free port and PORT names another", async () => {
      siteDir = makeSiteDirectory();
      webPort = await freePort();
      otherPort = await freePort();
    });

    When("the static server starts", async () => {
      startStaticServer(siteDir, { ...process.env, PORT: String(otherPort), WAHIDYANKF_WWW_PORT: String(webPort) });
      await expect(waitUntilAnswers(webPort, Date.now() + START_DEADLINE_MS)).resolves.toBe(true);
    });

    Then("the server answers on the port named by WAHIDYANKF_WWW_PORT", async () => {
      await expect(answers(webPort)).resolves.toBe(true);
    });

    // @scenario specs/behaviours/configuration.feature: The local server listens on the port named by WAHIDYANKF_WWW_PORT
    And("the port named by PORT stays closed", async () => {
      await expect(answers(otherPort)).resolves.toBe(false);
    });
  });
});
