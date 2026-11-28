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

const LINE_BREAK = /\r?\n/;
const RUNNER = /\bgate\.ts\s+run\b(.*)$/;
const SURFACE = /--surface\s+(\S+)/;
const ENTRY = /--entry\s+(\S+)/;
const JOB = /^ {2}([A-Za-z0-9_-]+):\s*$/;
const ITEM = /^( *)- /;
// Shell lines that configure a hook without running a command.
const PLUMBING = /^(set\s|PATH=|export\s+PATH(=|$))/;
const UNSAFE_STEP = [/continue-on-error:\s*true/, /\|\|\s*true\b/, /\|\|\s*:(?=\s|$)/, /\bset\s+\+e\b/];

export function runnerCalls(text: string): RunnerCall[] {
  return text.split(LINE_BREAK).flatMap((line) => {
    const tail = RUNNER.exec(line)?.[1] ?? "";
    const surface = SURFACE.exec(tail)?.[1];
    return surface === undefined ? [] : [{ surface, entry: ENTRY.exec(tail)?.[1] }];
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
    if (line.startsWith("#")) continue;
    if (/^\S/.test(line)) {
      inJobs = line.startsWith("jobs:");
      step = undefined;
      continue;
    }
    if (!inJobs) continue;
    const jobKey = JOB.exec(line);
    if (jobKey) {
      job = jobKey[1];
      step = undefined;
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      step = { indent: item[1].length, lines: [line] };
      steps.push({ job, lines: step.lines });
      continue;
    }
    if (step && (line.trim() === "" || indentOf(line) > step.indent)) step.lines.push(line);
    else step = undefined;
  }
  return steps.map((s) => ({ job: s.job, text: s.lines.join("\n").trimEnd() }));
}

export function unsafeStep(text: string): boolean {
  return UNSAFE_STEP.some((pattern) => pattern.test(text));
}
