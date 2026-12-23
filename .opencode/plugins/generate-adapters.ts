// Generate this machine's agent adapters when OpenCode loads this project and when it creates a session here. The script
// bounds its own wait, reports its failure as one warning, and exits 0, so nothing here waits for it.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/generate-local-adapters.sh", import.meta.url));
// Runs the adapter script; a failed run rejects with the error, which carries the stderr and stdout it printed.
const runScript = async (command: string, args: readonly string[]): Promise<{ readonly stderr: string }> =>
  new Promise((resolve, reject) => {
    execFile(command, args, (failure, stdout, stderr) => {
      if (failure !== null) {
        const failed: Error = Object.assign(failure, { stderr, stdout });
        reject(failed);
        return;
      }
      resolve({ stderr });
    });
  });

interface Events {
  readonly subscribe: (filter: { readonly types: readonly string[] }) => AsyncIterable<unknown>;
}

// The text of a failed run: its stderr when it printed any, otherwise the error's message.
function failureText(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return String(error);
  }
  const stderr = "stderr" in error && typeof error.stderr === "string" ? error.stderr.trim() : "";
  if (stderr !== "") {
    return stderr;
  }
  return "message" in error && typeof error.message === "string" ? error.message : "";
}

function warn(text: string): void {
  if (text !== "") {
    console.warn(text);
  }
}

// The background work this plugin started. Each promise settles without rejecting, so a stored one is never lost.
const background = { generation: Promise.resolve(), watch: Promise.resolve() };

const plugin = {
  id: "generate-adapters",
  setup: async ({ event }: { readonly event: Events }): Promise<void> => {
    let running = false;
    const generate = async (): Promise<void> => {
      if (running) {
        return;
      }
      running = true;
      try {
        const { stderr } = await runScript("bash", [script]);
        warn(stderr.trim());
      } catch (error: unknown) {
        warn(failureText(error));
      } finally {
        running = false;
      }
    };
    const launch = (): void => {
      background.generation = generate();
    };
    // OpenCode can create a project's first session before it loads the project's plugins, so loading generates too.
    launch();
    const watchSessions = async (): Promise<void> => {
      try {
        for await (const _ of event.subscribe({ types: ["session.created"] })) {
          launch();
        }
      } catch (error: unknown) {
        console.warn(`warning: adapter generation stopped watching: ${String(error)}`);
      }
    };
    background.watch = watchSessions();
  },
};

export default plugin;
