// The wiring rules of the test and gate contract (W01, W02, W04, W05, W07, W08, W09). Pure: the caller reads the
// registry, the hook files, and the workflow files, and passes their text in.

import { entriesOn, isLocalSurface, LOCAL_SURFACES } from "./registry.ts";
import type { GateEntry, Registry } from "./registry.ts";
import { rawHookCommands, runnerCalls, unsafeStep, workflowJobs, workflowSteps } from "./scan.ts";
import type { RunnerCall } from "./scan.ts";

export type WiringRule = "W01" | "W02" | "W04" | "W05" | "W07" | "W08" | "W09";

// The job that gates the required pull-request check. Every other job of its workflow file must be in its needs list.
const AGGREGATE_JOB = "quality-gate";

export interface Finding {
  readonly rule: WiringRule;
  readonly id: string;
  readonly surface: string;
  readonly path: string;
  readonly message: string;
}

export interface WiringInput {
  readonly registry: Registry;
  readonly hooks: Readonly<Record<string, string>>;
  readonly workflows: Readonly<Record<string, string>>;
}

interface Caller {
  readonly path: string;
  readonly calls: readonly RunnerCall[];
}

interface Step extends Caller {
  readonly job: string;
  readonly text: string;
}

const finding = (rule: WiringRule, fields: Omit<Finding, "rule">): Finding => ({ rule, ...fields });
const basename = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

function undeclaredSurfaces(registry: Registry, callers: readonly Caller[]): Finding[] {
  const declared: readonly string[] = registry.surfaces;
  return callers.flatMap((caller) =>
    caller.calls
      .filter((call) => !declared.includes(call.surface))
      .map((call) =>
        finding("W02", {
          id: call.entry ?? "",
          message: `${caller.path} calls the runner for surface "${call.surface}", which the registry does not declare`,
          path: caller.path,
          surface: call.surface,
        }),
      ),
  );
}

function uncalledSurfaces(registry: Registry, callers: readonly Caller[]): Finding[] {
  const called = (surface: string): boolean =>
    callers.some((caller) => caller.calls.some((call) => call.surface === surface));
  return registry.surfaces
    .filter((surface) => entriesOn(registry, surface).length > 0 && !called(surface))
    .map((surface) =>
      finding("W01", {
        id: "",
        message: `surface "${surface}" has entries and no hook or workflow step calls it through the runner`,
        path: "",
        surface,
      }),
    );
}

function missingHookFiles(registry: Registry, hooks: Readonly<Record<string, string>>): Finding[] {
  const names = new Set(Object.keys(hooks).map((hookPath) => basename(hookPath)));
  return LOCAL_SURFACES.filter((surface) => entriesOn(registry, surface).length > 0 && !names.has(surface)).map(
    (surface) =>
      finding("W04", {
        id: "",
        message: `local surface "${surface}" has entries and no hook file named "${surface}"`,
        path: "",
        surface,
      }),
  );
}

function unsafeSteps(steps: readonly Step[]): Finding[] {
  return steps
    .filter((step) => step.calls.length > 0 && unsafeStep(step.text))
    .map((step) =>
      finding("W05", {
        id: "",
        message: `step in job "${
          step.job
        }" calls the runner but cannot fail (continue-on-error, "|| true", "|| :", or "set +e")`,
        path: step.path,
        surface: step.calls[0]?.surface ?? "",
      }),
    );
}

// A local hook may only dispatch the runner. Any other command line is an entry outside every allowed list.
function rawHookLines(hooks: Readonly<Record<string, string>>): Finding[] {
  return Object.entries(hooks)
    .filter(([path]) => isLocalSurface(basename(path)))
    .flatMap(([path, text]) => {
      const surface = basename(path);
      return rawHookCommands(text).map((line) =>
        finding("W07", {
          id: line,
          message: `"${line}" is outside the allowed list of ${surface}; a hook only dispatches the runner`,
          path,
          surface,
        }),
      );
    });
}

function entriesOutsideAllowedList(registry: Registry): Finding[] {
  return LOCAL_SURFACES.flatMap((surface) =>
    entriesOn(registry, surface)
      .filter((entry) => !registry.allowedKinds[surface].includes(entry.kind))
      .map((entry) =>
        finding("W07", {
          id: entry.id,
          message: `entry "${entry.id}" (${entry.kind}) is outside the allowed list of ${surface}`,
          path: "registry",
          surface,
        }),
      ),
  );
}

function notRun(entry: GateEntry, workflows: Readonly<Record<string, string>>): string {
  const raw = Object.keys(workflows).find((path) => (workflows[path] ?? "").includes(entry.argv.join(" ")));
  if (raw === undefined) {
    return `pull-request entry "${entry.id}" is not run by any workflow job through the runner's --entry selector`;
  }
  return `pull-request entry "${entry.id}" runs as a raw command in ${raw}, not through the runner's --entry selector`;
}

function pullRequestSelection(
  registry: Registry,
  steps: readonly Step[],
  workflows: Readonly<Record<string, string>>,
): Finding[] {
  return entriesOn(registry, "pull-request").flatMap((entry): Finding[] => {
    const jobs = new Set(
      steps
        .filter((step) => step.calls.some((call) => call.surface === "pull-request" && call.entry === entry.id))
        .map((step) => `${step.path}#${step.job}`),
    );
    if (jobs.size === 1) {
      return [];
    }
    const message =
      jobs.size === 0
        ? notRun(entry, workflows)
        : `pull-request entry "${entry.id}" is run by ${
            jobs.size
          } workflow jobs through --entry; exactly one is required`;
    return [finding("W08", { id: entry.id, message, path: "", surface: "pull-request" })];
  });
}

// W09: a failing job must fail the aggregate job, so every other job of its workflow must be in the needs list.
function aggregateNeeds(workflows: Readonly<Record<string, string>>): Finding[] {
  return Object.entries(workflows).flatMap(([path, text]) => {
    const jobs = workflowJobs(text);
    const aggregate = jobs.find((job) => job.name === AGGREGATE_JOB);
    if (aggregate === undefined) {
      return [];
    }
    return jobs
      .filter((job) => job.name !== AGGREGATE_JOB && !aggregate.needs.includes(job.name))
      .map((job) =>
        finding("W09", {
          id: job.name,
          message: `job "${job.name}" in ${path} is not in the needs list of the aggregate job "${AGGREGATE_JOB}"`,
          path,
          surface: "pull-request",
        }),
      );
  });
}

export function checkWiring(input: WiringInput): Finding[] {
  const { registry, hooks, workflows } = input;
  const hookCallers: Caller[] = Object.entries(hooks).map(([path, text]) => ({ calls: runnerCalls(text), path }));
  const steps: Step[] = Object.entries(workflows).flatMap(([path, text]) =>
    workflowSteps(text).map((step) => ({ calls: runnerCalls(step.text), job: step.job, path, text: step.text })),
  );
  const callers: Caller[] = [...hookCallers, ...steps];
  return [
    ...undeclaredSurfaces(registry, callers),
    ...uncalledSurfaces(registry, callers),
    ...missingHookFiles(registry, hooks),
    ...unsafeSteps(steps),
    ...rawHookLines(hooks),
    ...entriesOutsideAllowedList(registry),
    ...pullRequestSelection(registry, steps, workflows),
    ...aggregateNeeds(workflows),
  ];
}
