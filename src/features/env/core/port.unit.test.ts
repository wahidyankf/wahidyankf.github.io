import { describe, expect, it } from "vitest";
import { resolvePort } from "./port";

// The fallback the cases below pass in, and the port numbers at the two ends of the valid range.
const FALLBACK = 3201;
const DEFAULT_PORT = 3000;
const LOWEST_PORT = 1;
const HIGHEST_PORT = 65_535;
const WWW_PORT = 4010;
const SHELL_PORT = 5000;

describe("resolvePort", () => {
  it("returns the port WAHIDYANKF_WWW_PORT names", () => {
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: String(WWW_PORT) }, FALLBACK)).toBe(WWW_PORT);
  });

  it("accepts the lowest and the highest valid port", () => {
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: String(LOWEST_PORT) }, FALLBACK)).toBe(LOWEST_PORT);
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: String(HIGHEST_PORT) }, FALLBACK)).toBe(HIGHEST_PORT);
  });

  it("falls back when WAHIDYANKF_WWW_PORT is unset", () => {
    expect(resolvePort({}, FALLBACK)).toBe(FALLBACK);
  });

  it.each(["", "0", "65536", "-1", "3.5", "abc", " 4010", "4010x", "0x1F90"])(
    "falls back when WAHIDYANKF_WWW_PORT is %j",
    (value) => {
      expect(resolvePort({ WAHIDYANKF_WWW_PORT: value }, FALLBACK)).toBe(FALLBACK);
    },
  );

  it("never reads PORT, even when WAHIDYANKF_WWW_PORT is not usable", () => {
    expect(resolvePort({ PORT: String(SHELL_PORT) }, DEFAULT_PORT)).toBe(DEFAULT_PORT);
    expect(resolvePort({ PORT: String(SHELL_PORT), WAHIDYANKF_WWW_PORT: "" }, DEFAULT_PORT)).toBe(DEFAULT_PORT);
  });
});
