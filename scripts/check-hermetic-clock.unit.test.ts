import { describe, expect, it, vi } from "vitest";

import {
  check,
  clockReads,
  globToRegExp,
  isUnitLevel,
  listTrackedFiles,
  main,
  MESSAGE,
} from "./check-hermetic-clock.ts";

// The fixture spells the call in pieces, so this test file is clean under the check it tests.
const CLOCK_CALL = ["new", "Date()"].join(" ");

describe("hermetic clock check", () => {
  it("matches a path glob with ** and * segments", () => {
    expect(globToRegExp("src/**/*.unit.test.ts").test("src/a/b.unit.test.ts")).toBe(true);
    expect(globToRegExp("src/**/*.unit.test.ts").test("src/a.ts")).toBe(false);
    expect(globToRegExp("src/test/**").test("src/test/setup.ts")).toBe(true);
    expect(globToRegExp("src/test/**").test("src/testing.ts")).toBe(false);
  });

  it("selects the unit-level files and no others", () => {
    expect(isUnitLevel("scripts/gates/cli.unit.test.ts")).toBe(true);
    expect(isUnitLevel("tests/bdd/home.steps.ts")).toBe(true);
    expect(isUnitLevel("tests/integration/cv-pdf.integration.test.ts")).toBe(false);
    expect(isUnitLevel("src/features/cv/core/data.ts")).toBe(false);
  });

  it("reports each line that reads the clock and skips comment lines", () => {
    const text = [
      `const now = ${CLOCK_CALL};`,
      `// ${CLOCK_CALL} in a comment`,
      `  * ${CLOCK_CALL}`,
      "const fixed = new Date(0);",
    ].join("\n");
    expect(clockReads("src/a.unit.test.ts", text)).toEqual([`src/a.unit.test.ts:1: ${MESSAGE}`]);
  });

  it("checks only unit-level paths", () => {
    const read = (): string => `const t = ${CLOCK_CALL};`;
    expect(check(["src/a.unit.test.ts", "src/a.ts"], read)).toEqual([`src/a.unit.test.ts:1: ${MESSAGE}`]);
  });

  it("exits 1 with each finding when a unit-level file reads the clock", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const read = (): string => `const t = ${CLOCK_CALL};`;
    expect(main(() => ["src/a.unit.test.ts"], read)).toBe(1);
    expect(error).toHaveBeenCalledWith(`src/a.unit.test.ts:1: ${MESSAGE}`);
    error.mockRestore();
  });

  it("splits the NUL-separated Git listing into paths", () => {
    expect(listTrackedFiles(() => "src/a.ts\x00\x00src/b.ts\x00")).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it("exits 0 when no unit-level file reads the clock", () => {
    expect(
      main(
        () => ["src/a.ts"],
        () => `const t = ${CLOCK_CALL};`,
      ),
    ).toBe(0);
  });
});
