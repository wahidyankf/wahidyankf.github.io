// Pure helpers for the runner's dispatch: the ranges a push sends, and the variables an entry's argv names.

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

export interface PushUpdate {
  readonly localRef: string;
  readonly localSha: string;
  readonly remoteRef: string;
  readonly remoteSha: string;
}

export interface Range {
  readonly base: string;
  readonly head: string;
}

const ZERO_ID = /^0+$/u;
const REF_UPDATE_FIELDS = 4;

// Reads Git's pre-push standard input: one "<local ref> <local sha> <remote ref> <remote sha>" line per ref.
export function parsePushUpdates(text: string): Result<PushUpdate[]> {
  const updates: PushUpdate[] = [];
  for (const line of text.split(/\r?\n/u)) {
    if (line.trim() === "") {
      continue;
    }
    const fields = line.trim().split(/\s+/u);
    if (fields.length !== REF_UPDATE_FIELDS) {
      return { error: `malformed ref-update line: ${line}`, ok: false };
    }
    const [localRef = "", localSha = "", remoteRef = "", remoteSha = ""] = fields;
    updates.push({ localRef, localSha, remoteRef, remoteSha });
  }
  return { ok: true, value: updates };
}

// Each pushed ref screens the commits from its remote tip to its local tip. A new ref has no remote tip, so it
// screens from the fallback base; a deleted ref sends no commits.
export function pushRanges(updates: readonly PushUpdate[], fallbackBase: string | undefined): Result<Range[]> {
  const ranges: Range[] = [];
  for (const update of updates) {
    if (ZERO_ID.test(update.localSha)) {
      continue;
    }
    const base = ZERO_ID.test(update.remoteSha) ? fallbackBase : update.remoteSha;
    if (base === undefined) {
      return { error: `cannot resolve refs/remotes/origin/main as the base of new ref ${update.localRef}`, ok: false };
    }
    ranges.push({ base, head: update.localSha });
  }
  return { ok: true, value: ranges };
}

// Replaces each ${NAME} token with the variable's value. A token whose variable is unset or empty refuses the
// whole argv: a scan that cannot name its input must not run.
export function expandArgv(
  argv: readonly string[],
  vars: Readonly<Record<string, string | undefined>>,
): Result<string[]> {
  const missing: string[] = [];
  const value = argv.map((arg) =>
    arg.replaceAll(/\$\{(?<name>\w+)\}/gu, (_token: string, name: string) => {
      const found = vars[name];
      if (found !== undefined && found !== "") {
        return found;
      }
      missing.push(name);
      return "";
    }),
  );
  if (missing.length === 0) {
    return { ok: true, value };
  }
  return { error: `${[...new Set(missing)].join(", ")} not set`, ok: false };
}
