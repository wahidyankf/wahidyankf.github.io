import { describe, expect, it } from "vitest";
import { expandArgv, parsePushUpdates, pushRanges } from "./dispatch.ts";

const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);
const ZERO = "0".repeat(40);

describe("parsePushUpdates", () => {
  it("reads each ref-update line of standard input", () => {
    const text = "refs/heads/main " + SHA_B + " refs/heads/main " + SHA_A + "\n\n";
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
      error: expect.stringContaining("malformed"),
    });
  });
});

describe("pushRanges", () => {
  const update = (localSha: string, remoteSha: string) => ({
    localRef: "refs/heads/main",
    localSha,
    remoteRef: "refs/heads/main",
    remoteSha,
  });

  it("screens each pushed range from the remote tip to the local tip", () => {
    expect(pushRanges([update(SHA_B, SHA_A)], undefined)).toEqual({ ok: true, value: [{ base: SHA_A, head: SHA_B }] });
  });

  it("uses the fallback base for a ref the remote does not have yet", () => {
    expect(pushRanges([update(SHA_B, ZERO)], SHA_A)).toEqual({ ok: true, value: [{ base: SHA_A, head: SHA_B }] });
  });

  it("refuses a new ref when no fallback base resolves", () => {
    expect(pushRanges([update(SHA_B, ZERO)], undefined)).toEqual({
      ok: false,
      error: expect.stringContaining("refs/remotes/origin/main"),
    });
  });

  it("sends no commits for a deleted ref", () => {
    expect(pushRanges([update(ZERO, SHA_A)], undefined)).toEqual({ ok: true, value: [] });
  });
});

describe("expandArgv", () => {
  it("replaces each variable token inside an argument", () => {
    expect(expandArgv(["commitlint", "--from", "${A}", "x${B}y"], { A: "one", B: "two" })).toEqual({
      ok: true,
      value: ["commitlint", "--from", "one", "xtwoy"],
    });
  });

  it("leaves arguments without tokens alone", () => {
    expect(expandArgv(["npm", "run", "lint"], {})).toEqual({ ok: true, value: ["npm", "run", "lint"] });
  });

  it("refuses a token whose variable is unset or empty, naming each one once", () => {
    expect(expandArgv(["${A}", "${A}", "${B}"], { B: "" })).toEqual({ ok: false, error: "A, B not set" });
  });
});
