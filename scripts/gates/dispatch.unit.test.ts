import { describe, expect, it } from "vitest";
import { expandArgv, parsePushUpdates, pushRanges } from "./dispatch.ts";
import type { PushUpdate } from "./dispatch.ts";

// Vitest's asymmetric matchers are typed any. Holding them as unknown keeps the assertions typed.
const containing = (text: string): unknown => expect.stringContaining(text);

const SHA_LENGTH = 40;
const SHA_A = "a".repeat(SHA_LENGTH);
const SHA_B = "b".repeat(SHA_LENGTH);
const ZERO = "0".repeat(SHA_LENGTH);

// A lookup with no entry yields no fallback base, as a push to a new ref has none to start from.
const noFallback = new Map<string, string>().get("origin/main");

const update = (localSha: string, remoteSha: string): PushUpdate => ({
  localRef: "refs/heads/main",
  localSha,
  remoteRef: "refs/heads/main",
  remoteSha,
});

describe("parsePushUpdates", () => {
  it("reads each ref-update line of standard input", () => {
    const text = `refs/heads/main ${SHA_B} refs/heads/main ${SHA_A}\n\n`;
    expect(parsePushUpdates(text)).toEqual({
      ok: true,
      value: [{ localRef: "refs/heads/main", localSha: SHA_B, remoteRef: "refs/heads/main", remoteSha: SHA_A }],
    });
  });

  it("reads empty input as no updates", () => {
    expect(parsePushUpdates("")).toEqual({ ok: true, value: [] });
  });

  it("refuses a line that is not four fields", () => {
    expect(parsePushUpdates("refs/heads/main abc\n")).toEqual({
      ok: false,
      error: containing("malformed"),
    });
  });
});

describe("pushRanges", () => {
  it("screens each pushed range from the remote tip to the local tip", () => {
    expect(pushRanges([update(SHA_B, SHA_A)], noFallback)).toEqual({ ok: true, value: [{ base: SHA_A, head: SHA_B }] });
  });

  it("uses the fallback base for a ref the remote does not have yet", () => {
    expect(pushRanges([update(SHA_B, ZERO)], SHA_A)).toEqual({ ok: true, value: [{ base: SHA_A, head: SHA_B }] });
  });

  it("refuses a new ref when no fallback base resolves", () => {
    expect(pushRanges([update(SHA_B, ZERO)], noFallback)).toEqual({
      ok: false,
      error: containing("refs/remotes/origin/main"),
    });
  });

  it("sends no commits for a deleted ref", () => {
    expect(pushRanges([update(ZERO, SHA_A)], noFallback)).toEqual({ ok: true, value: [] });
  });
});

describe("expandArgv", () => {
  it("replaces each variable token inside an argument", () => {
    expect(expandArgv(["commitlint", "--from", `\${A}`, `x\${B}y`], { A: "one", B: "two" })).toEqual({
      ok: true,
      value: ["commitlint", "--from", "one", "xtwoy"],
    });
  });

  it("leaves arguments without tokens alone", () => {
    expect(expandArgv(["npm", "run", "lint"], {})).toEqual({ ok: true, value: ["npm", "run", "lint"] });
  });

  it("refuses a token whose variable is unset or empty, naming each one once", () => {
    expect(expandArgv([`\${A}`, `\${A}`, `\${B}`], { B: "" })).toEqual({ ok: false, error: "A, B not set" });
  });
});
