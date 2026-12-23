import { describe, expect, it } from "vitest";
import { resolvePort } from "./port";

describe("resolvePort", () => {
  it("returns the port WAHIDYANKF_WWW_PORT names", () => {
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: "4010" }, 3201)).toBe(4010);
  });

  it("accepts the lowest and the highest valid port", () => {
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: "1" }, 3201)).toBe(1);
    expect(resolvePort({ WAHIDYANKF_WWW_PORT: "65535" }, 3201)).toBe(65_535);
  });

  it("falls back when WAHIDYANKF_WWW_PORT is unset", () => {
    expect(resolvePort({}, 3201)).toBe(3201);
  });

  it.each(["", "0", "65536", "-1", "3.5", "abc", " 4010", "4010x", "0x1F90"])(
    "falls back when WAHIDYANKF_WWW_PORT is %j",
    (value) => {
      expect(resolvePort({ WAHIDYANKF_WWW_PORT: value }, 3201)).toBe(3201);
    },
  );

  it("never reads PORT, even when WAHIDYANKF_WWW_PORT is not usable", () => {
    expect(resolvePort({ PORT: "5000" }, 3000)).toBe(3000);
    expect(resolvePort({ PORT: "5000", WAHIDYANKF_WWW_PORT: "" }, 3000)).toBe(3000);
  });
});
