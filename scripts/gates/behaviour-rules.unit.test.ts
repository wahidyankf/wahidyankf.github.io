import { describe, expect, it } from "vitest";
import { checkBehaviourRules, FEATURE_DIR, loadCorpus } from "./behaviour-rules.ts";
import type { CorpusIO } from "./behaviour-rules.ts";

const SCRIPTS = ["test:integration", "check:wiring"];
const FILE = "specs/behaviours/sample.feature";
const OTHER = "specs/behaviours/other.feature";
const FORBIDDEN = ["unit", "integration", "e2e", "unit-exempt", "no-unit", "no-integration", "no-e2e"];
const VALID = ["  Scenario: Shows the page", "    When the reader opens it", "    Then the title is shown"];
const LOADS = ["  Scenario: Loads the file", "    When the file is read", "    Then its text is kept"];

// A feature file: its Feature line, a blank line, then the given lines.
function sample(...lines: readonly string[]): string {
  return ["Feature: Sample", "", ...lines].join("\n");
}

// A scenario that names its e2e exemption and alternative proof on line 3.
function exempted(proof: string): string {
  return sample(`  # Exemption(e2e): Local only; alternative-proof: ${proof}`, "  @e2e-exempt", ...LOADS);
}

function check(
  ...features: readonly { readonly path: string; readonly source: string }[]
): ReturnType<typeof checkBehaviourRules> {
  return checkBehaviourRules({ features, scripts: SCRIPTS });
}

// Files keyed by relative path, read the way the shell reads the real checkout.
function fakeIo(files: Readonly<Record<string, string>>): CorpusIO {
  return {
    readText: async (path) => {
      const text = new Map(Object.entries(files)).get(path);
      if (text === undefined) {
        throw new Error(`ENOENT: ${path}`);
      }
      return text;
    },
    readdir: async (dir) => {
      const prefix = `${dir}/`;
      const children = new Map<string, boolean>();
      for (const path of Object.keys(files)) {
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
    },
  };
}

describe("shape rule", () => {
  it("accepts a scenario with a When step and a Then step", () => {
    expect(check({ path: FILE, source: sample(...VALID) }).findings).toEqual([]);
  });

  it("names a scenario that has no Then step", () => {
    const source = sample("  Scenario: Shows the page", "    When the reader opens it");
    expect(check({ path: FILE, source }).findings).toEqual([`${FILE}: Scenario: Shows the page requires a Then step.`]);
  });

  it("names a scenario that has no When step", () => {
    const source = sample("  Scenario: Shows the page", "    Then the title is shown");
    expect(check({ path: FILE, source }).findings).toEqual([`${FILE}: Scenario: Shows the page requires a When step.`]);
  });

  it("names both missing steps, When first", () => {
    const source = sample("  Scenario: Shows the page", "    Given the page is open");
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}: Scenario: Shows the page requires a When step.`,
      `${FILE}: Scenario: Shows the page requires a Then step.`,
    ]);
  });

  it("matches step keywords in any case", () => {
    const source = sample("  Scenario: Shows the page", "    when the reader opens it", "    THEN the title is shown");
    expect(check({ path: FILE, source }).findings).toEqual([]);
  });

  it("checks each scenario of a file on its own", () => {
    const source = sample("  Scenario: First", "    When x", "  Scenario: Second", "    Then y");
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}: Scenario: First requires a Then step.`,
      `${FILE}: Scenario: Second requires a When step.`,
    ]);
  });

  it("does not count a Then line inside a docstring", () => {
    const source = sample("  Scenario: Shows the page", "    When x", '    """', "    Then not a step", '    """');
    expect(check({ path: FILE, source }).findings).toEqual([`${FILE}: Scenario: Shows the page requires a Then step.`]);
  });

  it("does not count a Then line inside a comment", () => {
    const source = sample("  Scenario: Shows the page", "    When x", "    # Then not a step");
    expect(check({ path: FILE, source }).findings).toEqual([`${FILE}: Scenario: Shows the page requires a Then step.`]);
  });

  it("applies the same rule to Scenario Outline, Scenario Template, and Example", () => {
    for (const declaration of ["Scenario Outline: Outlined", "Scenario Template: Templated", "Example: Exampled"]) {
      const source = sample(`  ${declaration}`, "    Given a page");
      expect(check({ path: FILE, source }).findings).toEqual([
        `${FILE}: ${declaration} requires a When step.`,
        `${FILE}: ${declaration} requires a Then step.`,
      ]);
    }
  });

  it("requires a Feature line", () => {
    const source = ["  Scenario: Shows the page", "    When x", "    Then y"].join("\n");
    expect(check({ path: FILE, source }).findings).toEqual([`${FILE}: missing Feature: declaration.`]);
  });

  it("requires at least one scenario", () => {
    expect(check({ path: FILE, source: sample() }).findings).toEqual([
      `${FILE}: feature must contain at least one scenario.`,
    ]);
  });
});

describe("forbidden tags", () => {
  it.each(FORBIDDEN)("forbids @%s on a scenario", (name) => {
    const source = sample(`  @${name}`, ...VALID);
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}:3: @${name} is forbidden; use only canonical exemption tags.`,
    ]);
  });

  it.each(FORBIDDEN)("forbids @%s on the feature", (name) => {
    const source = `@${name}\nFeature: Sample\n\n${VALID.join("\n")}`;
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}:1: @${name} is forbidden; use only canonical exemption tags.`,
    ]);
  });

  it("accepts the canonical exemption tags", () => {
    const source = sample("  @integration-exempt", "  @e2e-exempt", ...VALID);
    expect(check({ path: FILE, source }).findings).toEqual([]);
  });

  it("names only the forbidden tag on a line that mixes tags", () => {
    const source = sample("  @e2e-exempt @integration", ...VALID);
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}:3: @integration is forbidden; use only canonical exemption tags.`,
    ]);
  });
});

describe("alternative-proof references", () => {
  it("accepts a script and a scenario that exist", () => {
    expect(check({ path: FILE, source: exempted("test:integration / Loads the file") }).findings).toEqual([]);
  });

  it("accepts a scenario declared in another feature file", () => {
    const other = sample("  Scenario: Reads the file", "    When x", "    Then y");
    const report = check(
      { path: FILE, source: exempted("test:integration / Reads the file") },
      { path: OTHER, source: other },
    );
    expect(report.findings).toEqual([]);
  });

  it("names a target that package.json does not define", () => {
    expect(check({ path: FILE, source: exempted("test:nope / Loads the file") }).findings).toEqual([
      `${FILE}:3: alternative-proof target test:nope does not exist.`,
    ]);
  });

  it("names a scenario that no feature file declares", () => {
    expect(check({ path: FILE, source: exempted("test:integration / Nonexistent scenario") }).findings).toEqual([
      `${FILE}:3: alternative-proof scenario Nonexistent scenario does not exist.`,
    ]);
  });

  it("names both when neither exists", () => {
    expect(check({ path: FILE, source: exempted("test:nope / Nonexistent scenario") }).findings).toEqual([
      `${FILE}:3: alternative-proof target test:nope does not exist.`,
      `${FILE}:3: alternative-proof scenario Nonexistent scenario does not exist.`,
    ]);
  });

  it("requires the ' / scenario' part after the target", () => {
    expect(check({ path: FILE, source: exempted("test:integration") }).findings).toEqual([
      `${FILE}:3: alternative-proof must name a pnpm script and a scenario after ' / '.`,
    ]);
  });

  it("names an exemption comment that has no alternative proof", () => {
    const source = sample("  # Exemption(e2e): Local only", "  @e2e-exempt", ...LOADS);
    expect(check({ path: FILE, source }).findings).toEqual([
      `${FILE}:3: exemption comment must end with '; alternative-proof: <npm script> / <scenario>'.`,
    ]);
  });

  it("ignores comments that are not exemptions", () => {
    expect(check({ path: FILE, source: sample("  # Behaviour: GH-020", ...LOADS) }).findings).toEqual([]);
  });
});

describe("corpus", () => {
  it("names an empty corpus", () => {
    expect(checkBehaviourRules({ features: [], scripts: SCRIPTS }).findings).toEqual([
      `${FEATURE_DIR}: no feature files found.`,
    ]);
  });

  it("counts the features, scenarios, and alternative proofs of a clean corpus", () => {
    const report = check({ path: FILE, source: exempted("test:integration / Loads the file") });
    expect(report).toEqual({ features: 1, findings: [], proofs: 1, scenarios: 1 });
  });
});

describe("loadCorpus", () => {
  it("reads the script names and every feature file below the corpus directory", async () => {
    const corpus = await loadCorpus(
      fakeIo({
        "package.json": JSON.stringify({ scripts: { "check:wiring": "y", "test:integration": "x" } }),
        "specs/behaviours/README.md": "# Not a feature",
        "specs/behaviours/b.feature": "Feature: B",
        "specs/behaviours/nested/a.feature": "Feature: A",
        "specs/other/c.feature": "Feature: C",
      }),
    );
    expect(corpus.scripts).toEqual(["check:wiring", "test:integration"]);
    expect(corpus.features).toEqual([
      { path: "specs/behaviours/b.feature", source: "Feature: B" },
      { path: "specs/behaviours/nested/a.feature", source: "Feature: A" },
    ]);
  });

  it("rejects when the corpus directory is missing", async () => {
    await expect(loadCorpus(fakeIo({ "package.json": "{}" }))).rejects.toThrow("ENOENT");
  });
});
