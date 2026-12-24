// The classification of protected paths that the Pi extension beside this folder applies. It lives outside
// .pi/extensions/, so Pi does not load it as an extension of its own.
import { existsSync, realpathSync } from "node:fs";
import nodePath from "node:path";

// The glob forms that the pattern compiler rewrites.
const DIRECTORY_SUFFIX = "/**";
const DOUBLE_STAR_SLASH = "**/";
const DOUBLE_STAR = "**";

/**
 * Tells whether a value is a plain object: not null, not an array, and not a primitive.
 *
 * @param {unknown} value - The value to test.
 * @returns {value is Readonly<Record<string, unknown>>} Whether the value is a plain object.
 */
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * @param {unknown} value - The value to test.
 * @returns {value is string} Whether the value is a string.
 */
const isString = (value) => typeof value === "string";

/**
 * Reads a list of strings. A value that is not an array of strings yields no list at all.
 *
 * @param {unknown} value - The value to read.
 * @returns {readonly string[] | undefined} The strings, or undefined when the value is not a list of strings.
 */
const stringList = (value) => {
  if (!Array.isArray(value)) {
    return;
  }
  const strings = value.filter((item) => isString(item));
  return strings.length === value.length ? strings : undefined;
};

/**
 * Returns a value that must be a string, and throws a type error for any other value.
 *
 * @param {unknown} value - The value that must be a string.
 * @returns {string} The string.
 */
const requireString = (value) => {
  if (typeof value !== "string") {
    throw new TypeError("expected a string");
  }
  return value;
};

/**
 * @param {string} reason - Why the call is refused.
 * @returns {{ hookSpecificOutput: { hookEventName: string, permissionDecision: string, permissionDecisionReason: string } }} The refusal.
 */
function deny(reason) {
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason,
    },
  };
}

/**
 * Turns one protected-path glob into a case-insensitive regular expression.
 *
 * @param {string} glob - The glob, with ** and * segments.
 * @returns {RegExp} The expression that matches the paths the glob names.
 */
function pattern(glob) {
  const directory = glob.endsWith(DIRECTORY_SUFFIX);
  let body = glob;
  if (directory) {
    body = glob.slice(0, -DIRECTORY_SUFFIX.length);
  }
  let result = "^";
  for (let i = 0; i < body.length; i++) {
    if (body.slice(i, i + DOUBLE_STAR_SLASH.length) === DOUBLE_STAR_SLASH) {
      result += "(?:.*/)?";
      i += DOUBLE_STAR_SLASH.length - 1;
    } else if (body.slice(i, i + DOUBLE_STAR.length) === DOUBLE_STAR) {
      result += ".*";
      i++;
    } else if (body.charAt(i) === "*") {
      result += "[^/]*";
    } else if (body.charAt(i) === "?") {
      result += "[^/]";
    } else {
      result += body.charAt(i).replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
    }
  }
  return new RegExp(`${result}${directory ? "(?:/.*)?" : ""}$`, "iu");
}

/**
 * Resolves a path through its deepest existing ancestor, so a symbolic link is followed to its target.
 *
 * @param {string} path - The path to resolve.
 * @returns {string} The physical path.
 */
function physical(path) {
  let parent = path;
  while (!existsSync(parent)) {
    const next = nodePath.dirname(parent);
    if (next === parent) {
      return path;
    }
    parent = next;
  }
  return nodePath.resolve(realpathSync(parent), nodePath.relative(parent, path));
}

/**
 * Decides whether a tool call may run, against the repository's protected paths.
 *
 * @param {unknown} payload - The tool call: its name and its input.
 * @param {unknown} policy - The policy: the protected and allowed path globs.
 * @param {string} root - The repository root.
 * @param {string} [effectKind] - How the call's effect is resolved.
 * @returns {{ hookSpecificOutput: { hookEventName: string, permissionDecision: string, permissionDecisionReason: string } } | undefined} The refusal, or undefined when the call may run.
 */
export function decide(payload, policy, root, effectKind = "dereference") {
  if (!["namespace", "dereference"].includes(effectKind)) {
    return deny("Invalid repository effect kind; tool refused.");
  }
  if (!isRecord(payload) || !isRecord(payload.tool_input) || typeof payload.tool_name !== "string") {
    return deny("Invalid repository policy invocation; tool refused.");
  }
  const protectedList = isRecord(policy) ? stringList(policy.protected_paths) : undefined;
  const allowedList = isRecord(policy) ? stringList(policy.allowed_paths) : undefined;
  if (!isRecord(policy) || protectedList === undefined || allowedList === undefined) {
    return deny("Repository secret policy is invalid; tool refused.");
  }
  const protectedPatterns = protectedList.map((glob) => pattern(glob));
  const subtreePatterns = protectedList.filter((glob) => glob.endsWith("/**")).map((glob) => pattern(glob));
  const filePatterns = protectedList.filter((glob) => !glob.endsWith("/**")).map((glob) => pattern(glob));
  const allowedPatterns = allowedList.map((glob) => pattern(glob));
  const input = payload.tool_input;
  /**
   * @param {string} path - A path the call names.
   * @returns {boolean} Whether the path is protected.
   */
  const blocked = (path) => {
    const absolute = nodePath.resolve(requireString(input.workdir ?? root), path);
    // Only the endpoint may supply validated internal namespace effects. Raw native/CLI calls dereference.
    const effect =
      effectKind === "namespace"
        ? nodePath.resolve(physical(nodePath.dirname(absolute)), nodePath.basename(absolute))
        : physical(absolute);
    const candidates = [path, nodePath.relative(root, absolute), nodePath.relative(root, effect)];
    return candidates.some(
      (candidate) =>
        subtreePatterns.some((glob) => glob.test(candidate)) ||
        (filePatterns.some((glob) => glob.test(candidate)) && !allowedPatterns.some((glob) => glob.test(candidate))),
    );
  };
  if (input.include_ignored_files === true && protectedPatterns.length > 0) {
    return deny("Repository secret policy refuses searches that include ignored files.");
  }
  for (const path of [payload.requested_path, payload.target_path, input.file_path, input.path, input.relative_path]) {
    if (typeof path === "string" && blocked(path)) {
      return deny("Repository secret policy refuses this protected path.");
    }
  }
  if (payload.tool_name === "Bash") {
    if (typeof input.command !== "string") {
      return deny("Invalid shell invocation; tool refused.");
    }
    // Metadata reveals filenames only. Chaining, redirection or substitution ends this carve-out.
    if (
      /^\s*(?:rtk\s+)?(?:\/[-\w/.]+\/)?git\s+(?:check-ignore|ls-files|status)\b[^\n;&|<>`$()]*$/u.test(input.command)
    ) {
      return;
    }
    // Bounded literal reference guard, including quoted snippets and assignments. It is not a shell AST.
    const text = input.command.replaceAll(/["']/gu, "");
    const tokens = text.split(/[\s;|&()=<>`,]+/u).filter(Boolean);
    if (tokens.some((token) => blocked(token))) {
      return deny("Repository secret policy refuses shell references to protected paths.");
    }
  }
}
