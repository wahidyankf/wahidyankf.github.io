import { describe, expect, it, vi } from "vitest";
import { corpusIoOver, runCheckBehaviourRules } from "./check-behaviour-rules.ts";
import type { CorpusFileSystem } from "./check-behaviour-rules.ts";

const PATH = "specs/behaviours/sample.feature";
const USAGE = "usage: check-behaviour-rules.ts [--root <dir>]";
const CLEAN = "Feature: Sample\n\n  Scenario: Shows the page\n    When x\n    Then y\n";
const BROKEN = "Feature: Sample\n\n  Scenario: Shows the page\n    When x\n";

// A file system over files keyed by full path, answering the two reads the corpus makes.
function fakeFs(files: Record<string, string>): CorpusFileSystem {
  return {
    readFile: vi.fn(async (path: string) => {
      const text = files[path];
      if (text === undefined) {
        throw new Error(`ENOENT: ${path}`);
      }
      return text;
    }),
    readdir: vi.fn(async (dir: string) => {
      const prefix = `${dir}/`;
      const children = new Map<string, boolean>();
      for (const path of Object.keys(files)) {
        if (!path.startsWith(prefix)) {
          continue;
        }
        const [name, ...rest] = path.slice(prefix.length).split("/");
        children.set(name, rest.length > 0);
      }
      if (children.size === 0) {
        throw new Error(`ENOENT: ${dir}`);
      }
      return [...children].map(([name, directory]) => ({
        name,
        isDirectory: () => directory,
        isFile: () => !directory,
      }));
    }),
  };
}

describe("corpusIoOver", () => {
  it("resolves every read against the root", async () => {
    const fileSystem = fakeFs({ "/var/tmp/copy/package.json": "{}", "/var/tmp/copy/specs/a.feature": "Feature: A" });
    const io = corpusIoOver("/var/tmp/copy", fileSystem);
    expect(await io.readText("package.json")).toBe("{}");
    expect(fileSystem.readFile).toHaveBeenCalledWith("/var/tmp/copy/package.json", "utf8");
    expect((await io.readdir("specs")).map((entry) => entry.name)).toEqual(["a.feature"]);
    expect(fileSystem.readdir).toHaveBeenCalledWith("/var/tmp/copy/specs", { withFileTypes: true });
  });
});

describe("runCheckBehaviourRules", () => {
  it("checks the current directory when no root is named, and exits 0 on a clean corpus", async () => {
    const fileSystem = fakeFs({ "package.json": "{}", [PATH]: CLEAN });
    const out = vi.fn();
    const err = vi.fn();
    expect(await runCheckBehaviourRules([], fileSystem, out, err)).toBe(0);
    expect(fileSystem.readFile).toHaveBeenCalledWith("package.json", "utf8");
    expect(out).toHaveBeenCalledWith("behaviour rules: clean (features 1, scenarios 1, alternative proofs 0).");
    expect(err).not.toHaveBeenCalled();
  });

  it("checks the root named after --root", async () => {
    const fileSystem = fakeFs({ "/var/tmp/copy/package.json": "{}", [`/var/tmp/copy/${PATH}`]: CLEAN });
    expect(await runCheckBehaviourRules(["--root", "/var/tmp/copy"], fileSystem, vi.fn(), vi.fn())).toBe(0);
    expect(fileSystem.readFile).toHaveBeenCalledWith("/var/tmp/copy/package.json", "utf8");
  });

  it("writes one finding per line to stderr and exits 1", async () => {
    const out = vi.fn();
    const err = vi.fn();
    expect(await runCheckBehaviourRules([], fakeFs({ "package.json": "{}", [PATH]: BROKEN }), out, err)).toBe(1);
    expect(err).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledWith(`${PATH}: Scenario: Shows the page requires a Then step.`);
    expect(out).not.toHaveBeenCalled();
  });

  it("rejects a malformed argument list with exit 2 and the usage line", async () => {
    for (const args of [["--root"], ["--bogus"], ["--root", ""], ["extra", "args"]]) {
      const fileSystem = fakeFs({});
      const err = vi.fn();
      expect(await runCheckBehaviourRules(args, fileSystem, vi.fn(), err)).toBe(2);
      expect(err).toHaveBeenCalledWith(USAGE);
      expect(fileSystem.readFile).not.toHaveBeenCalled();
    }
  });

  it("names a read failure and exits 1", async () => {
    const err = vi.fn();
    expect(await runCheckBehaviourRules([], fakeFs({}), vi.fn(), err)).toBe(1);
    expect(err).toHaveBeenCalledWith("check-behaviour-rules: ENOENT: package.json");
  });
});
