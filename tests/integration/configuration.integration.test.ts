import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";

const workspaceRoot = path.resolve(import.meta.dirname, "../..");
const tsx = path.join(workspaceRoot, "node_modules/.bin/tsx");
const runOnPort = path.join(workspaceRoot, "scripts/run-on-port.ts");
const localBinaries = path.join(workspaceRoot, "node_modules/.bin");
const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/configuration.feature"));

const tmpDirs: string[] = [];
const servers: ChildProcess[] = [];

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

async function waitUntilAnswers(port: number): Promise<boolean> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (await answers(port)) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

function makeSiteDirectory(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "configuration-"));
  tmpDirs.push(dir);
  mkdirSync(path.join(dir, ".output/public"), { recursive: true });
  writeFileSync(path.join(dir, ".output/public/index.html"), "<!doctype html>\n<title>Configuration</title>\n");
  return dir;
}

// The server runs in its own process group so that stopping it also stops the tsx, node, and serve processes beneath.
function startStaticServer(cwd: string, env: NodeJS.ProcessEnv): void {
  const server = spawn(tsx, [runOnPort, "3000", "serve", ".output/public", "--listen"], {
    cwd,
    env: { ...env, PATH: localBinaries + path.delimiter + (env.PATH ?? "") },
    stdio: "ignore",
    detached: true,
  });
  servers.push(server);
}

async function stopStaticServer(server: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (server.pid === undefined || server.exitCode !== null || server.signalCode !== null) {
      resolve();
      return;
    }
    server.once("exit", () => {
      resolve();
    });
    process.kill(-server.pid, "SIGTERM");
  });
}

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
  AfterEachScenario(async () => {
    await Promise.all(servers.splice(0).map(stopStaticServer));
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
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
      startStaticServer(siteDir, { ...process.env, WAHIDYANKF_WWW_PORT: String(webPort), PORT: String(otherPort) });
      expect(await waitUntilAnswers(webPort)).toBe(true);
    });

    Then("the server answers on the port named by WAHIDYANKF_WWW_PORT", async () => {
      expect(await answers(webPort)).toBe(true);
    });

    // @scenario specs/behaviours/configuration.feature: The local server listens on the port named by WAHIDYANKF_WWW_PORT
    And("the port named by PORT stays closed", async () => {
      expect(await answers(otherPort)).toBe(false);
    });
  });
});
