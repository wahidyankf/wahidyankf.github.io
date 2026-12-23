// Generate this machine's agent adapters when a Pi session starts. The script reports its own failure as one warning
// and exits 0, and a session start never fails because of it.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/generate-local-adapters.sh", import.meta.url));

/**
 * Runs the adapter script and resolves with the warning it printed, or an empty string.
 *
 * @returns {Promise<string>} The trimmed stderr of the run.
 */
const runAdapterScript = () =>
  new Promise((resolve) => {
    execFile("bash", [script], { timeout: 120_000 }, (_error, _out, stderr) => resolve(stderr.trim()));
  });

/**
 * Registers the adapter generation on Pi's session start.
 *
 * @param {{ on: (name: string, handler: (event: unknown, ctx: { readonly hasUI: boolean, readonly ui: { notify: (message: string, level: string) => void } }) => Promise<void>) => void }} pi - Pi's extension API.
 */
function generateAdapters(pi) {
  pi.on("session_start", async (_event, ctx) => {
    const warning = await runAdapterScript();
    if (warning && ctx.hasUI) {
      ctx.ui.notify(warning, "warning");
    }
  });
}

export default generateAdapters;
