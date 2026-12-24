import { describe, expect, it, vi } from "vitest";
import {
  check,
  EXPORT_MESSAGE,
  exportFindings,
  listTrackedFiles,
  main,
  SVG_MESSAGE,
  svgTitleFindings,
} from "./check-lint-gaps";

const NUL = String.fromCodePoint(0);

// Test-file fixture: a test file exports a binding, every other file is a plain svg.
const contents = (path: string): string => (path.endsWith(".test.ts") ? "export const a = 1;" : "<svg />");

describe("check-lint-gaps svg titles", () => {
  it("accepts an svg whose child is a title", () => {
    const text = '<svg viewBox="0 0 1 1"><title>Home</title><path d="M0 0" /></svg>';
    expect(svgTitleFindings("src/a.tsx", text)).toEqual([]);
  });

  it("accepts a decorative svg hidden with aria-hidden", () => {
    expect(svgTitleFindings("src/a.tsx", '<svg aria-hidden="true" />')).toEqual([]);
    expect(svgTitleFindings("src/a.tsx", "<svg aria-hidden={true}><path /></svg>")).toEqual([]);
  });

  it("names a self-closing svg with no title, with its line", () => {
    expect(svgTitleFindings("src/a.tsx", "const a = 1;\n<svg />")).toEqual([`src/a.tsx:2: ${SVG_MESSAGE}`]);
  });

  it("names a svg whose body has no title", () => {
    expect(svgTitleFindings("src/a.tsx", "<svg><path /></svg>")).toHaveLength(1);
  });

  it("names a svg that never closes and has no title", () => {
    expect(svgTitleFindings("src/a.tsx", "<svg><path />")).toHaveLength(1);
  });

  it("finds nothing in a file with no svg", () => {
    expect(svgTitleFindings("src/a.tsx", "export const A = () => <div />;")).toEqual([]);
  });
});

describe("check-lint-gaps test exports", () => {
  it("accepts a test file with no export", () => {
    expect(exportFindings("src/a.test.ts", "const a = 1;\nit('a', () => {});")).toEqual([]);
  });

  it("names the first exported line of a test file", () => {
    expect(exportFindings("src/a.test.ts", "import x from 'y';\nexport const helper = 1;")).toEqual([
      `src/a.test.ts:2: ${EXPORT_MESSAGE}`,
    ]);
  });
});

describe("check-lint-gaps runner", () => {
  it("applies the svg check to component files and the export check to test files only", () => {
    const findings = check(["src/a.tsx", "src/b.ts", "src/c.test.ts", "scripts/d.tsx"], contents);
    expect(findings).toEqual([`src/a.tsx:1: ${SVG_MESSAGE}`, `src/c.test.ts:1: ${EXPORT_MESSAGE}`]);
  });

  it("writes each finding to stderr and exits 1 when a finding is reported", () => {
    const errors: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((message: string) => {
      errors.push(message);
    });
    const status = main(
      () => ["src/a.tsx"],
      () => "<svg />",
    );
    spy.mockRestore();
    expect(status).toBe(1);
    expect(errors).toEqual([`src/a.tsx:1: ${SVG_MESSAGE}`]);
  });

  it("exits 0 when no finding is reported", () => {
    expect(
      main(
        () => ["src/a.tsx", "src/a.test.ts"],
        () => "<svg><title>Home</title></svg>",
      ),
    ).toBe(0);
  });

  it("splits the NUL-separated listing and asks Git for the tracked paths", () => {
    const calls: string[][] = [];
    const files = listTrackedFiles((file, args) => {
      calls.push([file, ...args]);
      return `src/a.tsx${NUL}src/b.tsx${NUL}`;
    });
    expect(files).toEqual(["src/a.tsx", "src/b.tsx"]);
    expect(calls).toEqual([["git", "ls-files", "-z"]]);
  });
});
