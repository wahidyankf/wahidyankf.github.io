// Reads the gate calls a hook or a workflow makes. Plain text parsing: these files are small and fixed in shape,
// and the repository has no YAML parser dependency.

export interface RunnerCall {
  readonly surface: string;
  readonly entry: string | undefined;
}

export interface WorkflowStep {
  readonly job: string;
  readonly text: string;
}

export interface WorkflowJob {
  readonly name: string;
  readonly needs: readonly string[];
}

const LINE_BREAK = /\r?\n/u;
const RUNNER = /\bgate\.ts\s+run\b(?<tail>.*)$/u;
const SURFACE = /--surface\s+(?<surface>\S+)/u;
const ENTRY = /--entry\s+(?<entry>\S+)/u;
const JOB = /^ {2}(?<job>[A-Za-z0-9_-]+):\s*$/u;
const ITEM = /^(?<indent> *)- /u;
const NEEDS = /^ {4}needs:(?<value>.*)$/u;
const NEEDS_ITEM = /^ {6}- (?<item>.+)$/u;
const JOB_KEY = /^ {4}\S/u;
// Shell lines that configure a hook without running a command.
const PLUMBING = /^(?:set\s|PATH=|export\s+PATH(?:=|$))/u;
const UNSAFE_STEP = [/continue-on-error:\s*true/u, /\|\|\s*true\b/u, /\|\|\s*:(?=\s|$)/u, /\bset\s+\+e\b/u];

export function runnerCalls(text: string): RunnerCall[] {
  return text.split(LINE_BREAK).flatMap((line) => {
    const tail = RUNNER.exec(line)?.groups?.tail ?? "";
    const surface = SURFACE.exec(tail)?.groups?.surface;
    return surface === undefined ? [] : [{ surface, entry: ENTRY.exec(tail)?.groups?.entry }];
  });
}

export function rawHookCommands(text: string): string[] {
  return text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#") && !PLUMBING.test(line) && !RUNNER.test(line));
}

const indentOf = (line: string): number => line.length - line.trimStart().length;

export function workflowSteps(text: string): WorkflowStep[] {
  const steps: { job: string; lines: string[] }[] = [];
  let inJobs = false;
  let job = "";
  let step: { indent: number; lines: string[] } | undefined;
  for (const line of text.split(LINE_BREAK)) {
    if (line.startsWith("#")) {
      continue;
    }
    if (/^\S/u.test(line)) {
      inJobs = line.startsWith("jobs:");
      step = undefined;
      continue;
    }
    if (!inJobs) {
      continue;
    }
    const jobKey = JOB.exec(line);
    if (jobKey) {
      job = jobKey.groups?.job ?? "";
      step = undefined;
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      step = { indent: (item.groups?.indent ?? "").length, lines: [line] };
      steps.push({ job, lines: step.lines });
      continue;
    }
    if (step && (line.trim() === "" || indentOf(line) > step.indent)) {
      step.lines.push(line);
    } else {
      step = undefined;
    }
  }
  return steps.map((s) => ({ job: s.job, text: s.lines.join("\n").trimEnd() }));
}

// The jobs of a workflow's jobs section, each with the job names its needs list gives (block, inline, or one name).
export function workflowJobs(text: string): WorkflowJob[] {
  const jobs: { name: string; needs: string[] }[] = [];
  let inJobs = false;
  let job: { name: string; needs: string[] } | undefined;
  let inNeedsList = false;
  for (const line of text.split(LINE_BREAK)) {
    if (line.startsWith("#")) {
      continue;
    }
    if (/^\S/u.test(line)) {
      inJobs = line.startsWith("jobs:");
      job = undefined;
      continue;
    }
    if (!inJobs) {
      continue;
    }
    const jobKey = JOB.exec(line);
    if (jobKey) {
      job = { name: jobKey.groups?.job ?? "", needs: [] };
      jobs.push(job);
      continue;
    }
    if (job === undefined) {
      continue;
    }
    const needs = NEEDS.exec(line);
    if (needs) {
      const value = needs.groups?.value ?? "";
      job.needs.push(...needsValue(value));
      inNeedsList = value.trim() === "";
      continue;
    }
    const item = NEEDS_ITEM.exec(line);
    if (inNeedsList && item) {
      job.needs.push(...needsValue(item.groups?.item ?? ""));
    } else if (JOB_KEY.test(line)) {
      inNeedsList = false;
    }
  }
  return jobs;
}

// The names in one needs value: "[a, b]", "a", or the item text of a block list.
function needsValue(value: string): string[] {
  const inline = /^\s*\[(?<items>.*)\]\s*$/u.exec(value);
  return (inline?.groups?.items ?? value)
    .split(",")
    .map((name) =>
      name
        .replace(/\s+#.*$/u, "")
        .trim()
        .replaceAll(/^["']|["']$/gu, ""),
    )
    .filter((name) => name !== "");
}

export function unsafeStep(text: string): boolean {
  return UNSAFE_STEP.some((pattern) => pattern.test(text));
}
