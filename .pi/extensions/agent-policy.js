// Pi's guard for this repository's protected paths. Every model tool call is judged by the repository's secret
// classification, .pi/lib/agent-secret-guard.mjs, against .agents/agent-policy.json, and a call that cannot be judged is
// refused. It enforces no resource boundary: this repository tracks no compute guard. Adapted from the shared catalog
// (commit `3fc68b4`), whose extension asks a policy endpoint this repository does not have.
import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import nodePath from "node:path";
import { fileURLToPath } from "node:url";

const guard = new URL("../lib/agent-secret-guard.mjs", import.meta.url);

/**
 * The part of the guard module that this extension calls.
 *
 * @typedef {{ decide: (payload: unknown, policy: unknown, root: string) => { readonly hookSpecificOutput: { readonly permissionDecisionReason: string } } | undefined }} GuardModule
 */

/**
 * Tells whether a loaded module exposes the decide function that this extension calls.
 *
 * @param {unknown} value - The loaded module.
 * @returns {value is GuardModule} Whether the module can judge a call.
 */
const isGuardModule = (value) =>
  typeof value === "object" && value !== null && "decide" in value && typeof value.decide === "function";
// The spaces that Pi's tools read as a plain space.
const spaces = /[\u{A0}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/gu;

// Opened rewrites a path as Pi's tools do before they open it, so the classification judges the same file.
/**
 * Rewrites a path as Pi's tools do before they open it, so the classification judges the same file.
 *
 * @param {string} path - The path as the tool names it.
 * @returns {string} The path the tool opens.
 */
function opened(path) {
  const plain = path.replaceAll(spaces, " ").replace(/^@/u, "");
  if (plain === "~" || plain.startsWith("~/")) {
    return nodePath.join(homedir(), plain.slice("~/".length));
  }
  return plain.startsWith("file://") ? fileURLToPath(plain) : plain;
}

// The arguments that Pi's own tools declare. A call to one of them that carries any other argument is refused, so the
// policy judges the same call that Pi runs.
const declared = new Map([
  ["read", ["path", "offset", "limit"]],
  ["write", ["path", "content"]],
  ["edit", ["path", "edits"]],
  ["bash", ["command", "timeout"]],
  ["powershell", ["command", "timeout"]],
  ["grep", ["pattern", "path", "glob", "ignoreCase", "literal", "context", "limit"]],
  ["find", ["pattern", "path", "limit"]],
  ["ls", ["path", "limit"]],
]);

// Refusal is why the extension itself refuses a call, or "". grep runs only without an including glob; a glob that
// starts with ! only excludes.
/**
 * Refusal is why the extension itself refuses a call, or "".
 *
 * @param {string} tool - The tool name.
 * @param {Readonly<Record<string, unknown>>} input - The tool arguments.
 * @returns {string} The reason, or "" when the call may run.
 */
function refusal(tool, input) {
  const known = declared.get(tool);
  const extra = known ? Object.keys(input).filter((name) => !known.includes(name)) : [];
  if (extra.length > 0) {
    return (
      `Repository policy refuses arguments that Pi's ${tool} tool does not declare: ${extra.join(", ")}. ` +
      "Remove them."
    );
  }
  const { glob } = input;
  const excludes = glob === undefined || (typeof glob === "string" && (glob === "" || glob.startsWith("!")));
  return tool === "grep" && !excludes
    ? "Repository secret policy runs grep only without an including glob. " +
        "Narrow the search with path instead; a glob that starts with ! may exclude."
    : "";
}

// Judge resolves with why the repository classification refuses the call, or "" when it may run. The classification is
// loaded for each call, so that a missing or broken file refuses instead of leaving Pi without a guard.
/**
 * Judges a call against the repository classification.
 *
 * @param {string} cwd - The working directory of the call.
 * @param {string} tool - The tool name.
 * @param {Readonly<Record<string, unknown>>} input - The tool arguments.
 * @returns {Promise<string>} The reason it is refused, or "" when it may run.
 */
async function judge(cwd, tool, input) {
  try {
    /** @type {unknown} */
    const loaded = await import(guard.href);
    if (!isGuardModule(loaded)) {
      throw new TypeError("The secret guard module exports no decide function.");
    }
    const { decide } = loaded;
    const root = realpathSync(fileURLToPath(new URL("../../", guard)));
    /** @type {unknown} */
    const policy = JSON.parse(readFileSync(new URL("../../.agents/agent-policy.json", guard), "utf-8"));
    const judged = { ...input };
    if (typeof judged.path === "string") {
      judged.path = nodePath.resolve(cwd, opened(judged.path));
    }
    const name = tool === "bash" || tool === "powershell" ? "Bash" : tool;
    const result = decide({ tool_input: judged, tool_name: name }, policy, root);
    return result?.hookSpecificOutput.permissionDecisionReason ?? "";
  } catch {
    return "Repository secret policy could not judge this call; tool refused.";
  }
}

/**
 * Registers the policy on Pi's tool-call event.
 *
 * @param {{ on: (name: string, handler: (event: { readonly toolName: string, readonly input: Readonly<Record<string, unknown>> }, ctx: { readonly cwd: string }) => Promise<{ block: boolean, reason: string } | undefined>) => void }} pi - Pi's extension API.
 */
function agentPolicy(pi) {
  pi.on("tool_call", async (event, ctx) => {
    const reason = refusal(event.toolName, event.input) || (await judge(ctx.cwd, event.toolName, event.input));
    return reason ? { block: true, reason } : undefined;
  });
}

export default agentPolicy;
