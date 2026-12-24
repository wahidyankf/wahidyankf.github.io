import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { corpusIoOver, runCheckBehaviourRules } from "./check-behaviour-rules.ts";
import type { CorpusFileSystem } from "./check-behaviour-rules.ts";

const PATH = "specs/behaviours/sample.feature";
const USAGE = "usage: check-behaviour-rules.ts [--root <dir>]";
const USAGE_EXIT = 2;
const CLEAN = "Feature: Sample\n\n  Scenario: Shows the page\n    When x\n    Then y\n";
const BROKEN = "Feature: Sample\n\n  Scenario: Shows the page\n    When x\n";

// A line sink: a mock that records each line the check writes.
const sink = (): Mock<(line: string) => void> => vi.fn<(line: string) => void>();

// A file system over files keyed by full path, answering the two reads the corpus makes.
function fakeFs(files: Readonly<Record<string, string>>): CorpusFileSystem {
  const contents = new Map(Object.entries(files));
  return {
    readFile: vi.fn<CorpusFileSystem["readFile"]>(async (path: string) => {
      const text = contents.get(path);
      if (text === undefined) {
        throw new Error(`ENOENT: ${path}`);
      }
      return text;
    }),
    readdir: vi.fn<CorpusFileSystem["readdir"]>(async (dir: string) => {
      const prefix = `${dir}/`;
      const children = new Map<string, boolean>();
      for (const path of contents.keys()) {
        if (!path.startsWith(prefix)) {
          continue;
        }
        const [name, ...rest] = path.slice(prefix.length).split("/");
        children.set(name ?? "", rest.length > 0);
      }
      if (children.size === 0) {
        throw new Error(`ENOENT: ${dir}`);
      }
      return [...children].map(([name, directory]) => ({
        isDirectory: () => directory,
        isFile: () => !directory,
        name,
      }));
    }),
  };
}

describe("corpusIoOver", () => {
  it("resolves every read against the root", async () => {
    const fileSystem = fakeFs({ "/var/tmp/copy/package.json": "{}", "/var/tmp/copy/specs/a.feature": "Feature: A" });
    const io = corpusIoOver("/var/tmp/copy", fileSystem);
    await expect(io.readText("package.json")).resolves.toBe("{}");
    expect(fileSystem.readFile).toHaveBeenCalledWith("/var/tmp/copy/package.json", "utf-8");
    const entries = await io.readdir("specs");
    expect(entries.map((entry) => entry.name)).toEqual(["a.feature"]);
    expect(fileSystem.readdir).toHaveBeenCalledWith("/var/tmp/copy/specs", { withFileTypes: true });
  });
});

describe("runCheckBehaviourRules", () => {
  it("checks the current directory when no root is named, and exits 0 on a clean corpus", async () => {
    const fileSystem = fakeFs({ [PATH]: CLEAN, "package.json": "{}" });
    const out = sink();
    const err = sink();
    await expect(runCheckBehaviourRules([], fileSystem, out, err)).resolves.toBe(0);
    expect(fileSystem.readFile).toHaveBeenCalledWith("package.json", "utf-8");
    expect(out).toHaveBeenCalledWith("behaviour rules: clean (features 1, scenarios 1, alternative proofs 0).");
    expect(err).not.toHaveBeenCalled();
  });

  it("checks the root named after --root", async () => {
    const fileSystem = fakeFs({ "/var/tmp/copy/package.json": "{}", [`/var/tmp/copy/${PATH}`]: CLEAN });
    await expect(runCheckBehaviourRules(["--root", "/var/tmp/copy"], fileSystem, sink(), sink())).resolves.toBe(0);
    expect(fileSystem.readFile).toHaveBeenCalledWith("/var/tmp/copy/package.json", "utf-8");
  });

  it("writes one finding per line to stderr and exits 1", async () => {
    const out = sink();
    const err = sink();
    await expect(runCheckBehaviourRules([], fakeFs({ [PATH]: BROKEN, "package.json": "{}" }), out, err)).resolves.toBe(
      1,
    );
    expect(err).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledWith(`${PATH}: Scenario: Shows the page requires a Then step.`);
    expect(out).not.toHaveBeenCalled();
  });

  it("rejects a malformed argument list with exit 2 and the usage line", async () => {
    const cases = [["--root"], ["--bogus"], ["--root", ""], ["extra", "args"]];
    await Promise.all(
      cases.map(async (args) => {
        const fileSystem = fakeFs({});
        const err = sink();
        await expect(runCheckBehaviourRules(args, fileSystem, sink(), err)).resolves.toBe(USAGE_EXIT);
        expect(err).toHaveBeenCalledWith(USAGE);
        expect(fileSystem.readFile).not.toHaveBeenCalled();
      }),
    );
  });

  it("names a read failure and exits 1", async () => {
    const err = sink();
    await expect(runCheckBehaviourRules([], fakeFs({}), sink(), err)).resolves.toBe(1);
    expect(err).toHaveBeenCalledWith("check-behaviour-rules: ENOENT: package.json");
  });
});
