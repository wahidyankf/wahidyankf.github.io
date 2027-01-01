#!/usr/bin/env bash
# Verify a precondition of the repository itself: Git ignores every path that scripts/protected-paths.json protects, in
# any letter case, under the real .gitignore. A ripgrep probe checks that a search with no glob, or with only negated
# globs, lists no protected stand-in. ripgrep must be installed: the probe fails when it is missing and never skips.
# Each case runs in a disposable fixture of synthetic files; the checkout under test is never written.
set -euo pipefail

while IFS= read -r name; do
	unset "$name"
done < <(git rev-parse --local-env-vars)
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_CONFIG_NOSYSTEM=1

repo=$(CDPATH='' cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
work=$(mktemp -d "${TMPDIR:-/tmp}/protected-paths-ignore.XXXXXX")
work=$(CDPATH='' cd -- "$work" && pwd -P)
trap 'rm -rf -- "$work"' EXIT HUP INT TERM

for required in scripts/protected-paths.json .gitignore; do
	[[ -f "$repo/$required" ]] || {
		printf 'FAIL: %s is missing\n' "$required" >&2
		exit 1
	}
done

# A version manager may resolve `node` only inside the checkout, so name the real binary before leaving it.
node_binary=$(cd "$repo" && node -p 'process.execPath')

"$node_binary" --input-type=module - "$repo" "$work" <<'JS'
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const [root, work] = process.argv.slice(2);
let failures = 0;
const fail = (message) => {
  console.error(`FAIL: ${message}`);
  failures += 1;
};

const policy = JSON.parse(readFileSync(join(root, "scripts/protected-paths.json"), "utf8"));
if (!Array.isArray(policy.protected_paths) || policy.protected_paths.length === 0)
  fail("the policy names no protected path");
if (!Array.isArray(policy.allowed_paths)) fail("the policy has no allowed_paths list");
if (failures) process.exit(1);

// Each glob becomes literal stand-ins: at the root and beside a consumer, with the tails and stems its shape can match.
function standIns(glob) {
  const names = [];
  const bare = glob.replace(/^\*\*\//, "");
  for (const prefix of ["", "apps/web/"]) {
    const tails = bare.endsWith("/**") ? ["", "/token", "/deep/key"] : [""];
    const stems = bare.includes("*") && !bare.endsWith("/**") ? ["", "rc", ".production"] : [""];
    for (const tail of tails)
      for (const stem of stems) names.push(prefix + bare.replace(/\/\*\*$/, "").replace(/\*$/, stem) + tail);
  }
  return names;
}
const hidden = policy.protected_paths.flatMap(standIns);
const templates = policy.allowed_paths.flatMap(standIns);
const upper = hidden.map((path) => path.toUpperCase());

// tree makes a repository with the real .gitignore and a synthetic file at each path.
function tree(name, paths) {
  const top = join(work, name);
  for (const path of [...paths, "docs/note.md"]) {
    mkdirSync(dirname(join(top, path)), { recursive: true });
    writeFileSync(join(top, path), "synthetic\n");
  }
  copyFileSync(join(root, ".gitignore"), join(top, ".gitignore"));
  spawnSync("git", ["init", "-q", top]);
  return top;
}
// ignored returns git check-ignore's status: 0 when Git ignores the path, 1 when it does not.
function ignored(top, path) {
  const args = ["-c", "core.excludesFile=/dev/null", "-c", "core.ignoreCase=false", "check-ignore", "--no-index", "-q"];
  return spawnSync("git", [...args, "--", path], { cwd: top }).status;
}

// Every protected stand-in is ignored in any letter case, and the neighbours of a protected folder stay ignored too.
const beside = ["libs/x/credentials/key", "libs/x/.env.local"];
const rules = tree("rules", beside);
for (const path of [...hidden, ...upper, ...beside])
  if (ignored(rules, path) !== 0) fail(`.gitignore does not ignore the protected path ${path}`);
for (const path of [...templates, "docs/note.md"])
  if (ignored(rules, path) !== 1) fail(`.gitignore ignores ${path}`);

// A search without a glob, or with only negated globs, lists no protected stand-in.
function searchProbe() {
  const files = ["secrets/token", "apps/web/credentials/key", ".env", "apps/web/.env.production", "apps/api/Secrets/key"];
  const top = tree("search", files);
  for (const glob of ["", "!x", "!secrets/**", "!.env*", "!*", "!!*", "!* ", "!**/[]l]", "!{[}],*}", "!\\"]) {
    const args = ["--no-config", "--no-ignore-global", "--files", "--null", "--hidden"];
    if (glob) args.push("--glob", glob);
    const probe = spawnSync("rg", args, { cwd: top, encoding: "utf8" });
    if (probe.error) {
      fail(`ripgrep cannot run: ${probe.error.message}`);
      return;
    }
    const listed = (probe.stdout ?? "").split("\0");
    const found = files.filter((path) => listed.includes(path));
    if (found.length || (!glob && !listed.includes("docs/note.md")))
      fail(`a search with the glob ${JSON.stringify(glob)} listed ${JSON.stringify(found)}`);
  }
}
if (spawnSync("rg", ["--version"]).error) fail("ripgrep is not installed, so the search probe cannot run");
else searchProbe();
if (failures) process.exit(1);
console.log("protected-path ignore rules: all cases pass");
JS
