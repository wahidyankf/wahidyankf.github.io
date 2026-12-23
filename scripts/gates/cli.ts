// The gate runner's commands: run, wiring, and list. Every effect reaches this module through the Ports
// argument, so the whole dispatch is testable without a filesystem, a process, or a clock. scripts/gate.ts is the
// only module that supplies real ports.

import { expandArgv, parsePushUpdates, pushRanges } from "./dispatch.ts";
import type { Result } from "./dispatch.ts";
import { entriesOn } from "./registry.ts";
import type { GateEntry, Registry } from "./registry.ts";
import { checkWiring } from "./wiring.ts";
import type { Finding } from "./wiring.ts";

export type Env = Readonly<Record<string, string | undefined>>;

export interface Ports {
  readonly env: Env;
  readonly loadRegistry: (file?: string) => Promise<Registry>;
  readonly readText: (path: string) => Promise<string>;
  readonly listFiles: (dir: string) => Promise<string[]>;
  readonly readStdin: () => Promise<string>;
  readonly resolveCommit: (ref: string) => Promise<string | undefined>;
  readonly spawn: (argv: readonly string[], env: Env) => Promise<number>;
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

// One command to start: the environment it runs in and the entry it runs.
interface Step {
  readonly env: Env;
  readonly entry: GateEntry;
}

interface RunCommand {
  readonly kind: "run";
  readonly surface: string;
  readonly entry: string | undefined;
  readonly messageFile: string | undefined;
}
interface WiringCommand {
  readonly kind: "wiring";
  readonly registryFile: string | undefined;
  readonly hooksDir: string;
  readonly workflowsDir: string;
}
export type Command = RunCommand | WiringCommand | { readonly kind: "list" };

// The exit status of a usage or configuration error. A flag list takes a name and a value per flag.
const ERROR_EXIT = 2;
const FLAG_STRIDE = 2;

const USAGE =
  "usage: gate.ts run --surface <surface> [--entry <id>] [--message-file <path>] | wiring [--registry-file <file>] [--hooks-dir <dir>] [--workflows-dir <dir>] | list";

const OPTIONS: Readonly<Record<string, readonly string[]>> = {
  run: ["--surface", "--entry", "--message-file"],
  wiring: ["--registry-file", "--hooks-dir", "--workflows-dir"],
  list: [],
};

export function parseCommand(args: readonly string[]): Result<Command> {
  const [name = "", ...rest] = args;
  if (!Object.hasOwn(OPTIONS, name)) {
    return { ok: false, error: USAGE };
  }
  const flags = parseFlags(rest, OPTIONS[name] ?? []);
  if (!flags.ok) {
    return flags;
  }
  const values = flags.value;
  switch (name) {
    case "run": {
      const surface = values["--surface"];
      if (surface === undefined) {
        return { ok: false, error: "run needs --surface" };
      }
      const command: RunCommand = {
        kind: "run",
        surface,
        entry: values["--entry"],
        messageFile: values["--message-file"],
      };
      return { ok: true, value: command };
    }
    case "wiring": {
      const command: WiringCommand = {
        kind: "wiring",
        registryFile: values["--registry-file"],
        hooksDir: values["--hooks-dir"] ?? ".husky",
        workflowsDir: values["--workflows-dir"] ?? ".github/workflows",
      };
      return { ok: true, value: command };
    }
    default: {
      return { ok: true, value: { kind: "list" } };
    }
  }
}

function parseFlags(args: readonly string[], allowed: readonly string[]): Result<Partial<Record<string, string>>> {
  const values: Record<string, string> = {};
  for (let i = 0; i < args.length; i += FLAG_STRIDE) {
    const flag = args.at(i);
    const value = args.at(i + 1);
    if (flag === undefined || !allowed.includes(flag)) {
      return { ok: false, error: `unknown option ${flag ?? ""}` };
    }
    if (value === undefined) {
      return { ok: false, error: `${flag} needs a value` };
    }
    values[flag] = value;
  }
  return { ok: true, value: values };
}

export async function main(args: readonly string[], ports: Ports): Promise<number> {
  const parsed = parseCommand(args);
  if (!parsed.ok) {
    ports.err(`gate: ${parsed.error}`);
    return ERROR_EXIT;
  }
  const command = parsed.value;
  if (command.kind === "list") {
    return list(await ports.loadRegistry(), ports);
  }
  if (command.kind === "wiring") {
    return wiring(command, ports);
  }
  return run(command, ports);
}

function list(registry: Registry, ports: Ports): number {
  for (const entry of registry.entries) {
    ports.out([entry.id, entry.kind, entry.scope, entry.surfaces.join(",")].join("\t"));
  }
  return 0;
}

async function wiring(command: WiringCommand, ports: Ports): Promise<number> {
  const registry = await ports.loadRegistry(command.registryFile);
  const findings = checkWiring({
    registry,
    hooks: await readTree(ports, command.hooksDir),
    workflows: await readTree(ports, command.workflowsDir),
  });
  if (findings.length === 0) {
    ports.out("wiring: clean");
    return 0;
  }
  for (const found of findings) {
    ports.out(formatFinding(found));
  }
  return 1;
}

async function readTree(ports: Ports, dir: string): Promise<Record<string, string>> {
  const names = await ports.listFiles(dir);
  const files = await Promise.all(
    names.map(async (name) => {
      const filePath = `${dir}/${name}`;
      return [filePath, await ports.readText(filePath)] as const;
    }),
  );
  return Object.fromEntries(files);
}

function formatFinding(found: Finding): string {
  return `${found.rule} ${found.path || "-"}: ${found.message}`;
}

async function run(command: RunCommand, ports: Ports): Promise<number> {
  const registry = await ports.loadRegistry();
  const declared: readonly string[] = registry.surfaces;
  if (!declared.includes(command.surface)) {
    ports.err(`gate: "${command.surface}" is not a declared surface`);
    return ERROR_EXIT;
  }
  const onSurface = entriesOn(registry, command.surface);
  const selected = command.entry === undefined ? onSurface : onSurface.filter((entry) => entry.id === command.entry);
  if (selected.length === 0 && command.entry !== undefined) {
    ports.err(`gate: entry "${command.entry}" is not declared on ${command.surface}`);
    return ERROR_EXIT;
  }
  if (selected.length === 0) {
    ports.out(`gate: no entries on ${command.surface}`);
    return 0;
  }
  const environments = await surfaceEnvironments(command, ports);
  if (!environments.ok) {
    ports.err(`gate: ${environments.error}`);
    return ERROR_EXIT;
  }
  if (environments.value.length === 0) {
    ports.out("gate: no commits to scan");
    return 0;
  }
  const steps = environments.value.flatMap((env) => selected.map((entry): Step => ({ env, entry })));
  return runInOrder(steps, ports);
}

// Runs each step after the one before it, and stops at the first step that fails or cannot expand its arguments.
async function runInOrder(steps: readonly Step[], ports: Ports): Promise<number> {
  const step = steps.at(0);
  if (step === undefined) {
    return 0;
  }
  const argv = expandArgv(step.entry.argv, step.env);
  if (!argv.ok) {
    ports.err(`gate: ${step.entry.id}: ${argv.error}`);
    return ERROR_EXIT;
  }
  const code = await ports.spawn(argv.value, step.env);
  return code === 0 ? runInOrder(steps.slice(1), ports) : code;
}

// One environment per run. A pre-push runs once per pushed range, each with its declared range in the environment.
async function surfaceEnvironments(command: RunCommand, ports: Ports): Promise<Result<Env[]>> {
  const base: Env = { ...ports.env, RHINO_GATE_SURFACE: command.surface, MESSAGE_FILE: command.messageFile };
  if (command.surface !== "pre-push") {
    return { ok: true, value: [base] };
  }
  const updates = parsePushUpdates(await ports.readStdin());
  if (!updates.ok) {
    return { ok: false, error: updates.error };
  }
  const fallback = await ports.resolveCommit("refs/remotes/origin/main");
  const ranges = pushRanges(updates.value, fallback);
  if (!ranges.ok) {
    return { ok: false, error: ranges.error };
  }
  const environments: Env[] = [];
  for (const range of ranges.value) {
    environments.push({ ...base, PUBLIC_SAFETY_BASE: range.base, PUBLIC_SAFETY_HEAD: range.head });
  }
  return { ok: true, value: environments };
}
