// The behaviour-rules gate: three structural checks over the canonical Gherkin corpus that the legacy behaviour checker
// ran and RHINO's behaviour coverage does not. Pure: the caller reads package.json and the feature files through a
// CorpusIO, and scripts/check-behaviour-rules.ts is the only module that supplies real files.

// Where the canonical corpus lives, relative to the root the caller checks.
export const FEATURE_DIR = "specs/behaviours";

// Tags that the corpus never carries; only the canonical exemption tags remain allowed.
const FORBIDDEN_TAGS: ReadonlySet<string> = new Set([
  "unit",
  "integration",
  "e2e",
  "unit-exempt",
  "no-unit",
  "no-integration",
  "no-e2e",
]);

const SCENARIO_LINE = /^(?:Scenario(?: Outline| Template)?|Example):/iu;
const SCENARIO_NAME = /^(?:Scenario(?: Outline| Template)?|Example):\s*(?<name>.+)$/iu;
const EXEMPTION = /^# Exemption\((?:integration|e2e)\): (?<summary>.+); alternative-proof: (?<proof>.+)$/u;
// The proof names a pnpm script, then a scenario after the required " / " separator.
const PROOF = /^(?<target>[a-z0-9-]+(?::[a-z0-9-]+)*)\s+\/\s+(?<scenario>\S.*)$/u;

export interface DirEntry {
  readonly name: string;
  readonly isDirectory: () => boolean;
  readonly isFile: () => boolean;
}

// The reads the rules make, relative to the root the caller chose.
export interface CorpusIO {
  readonly readText: (path: string) => Promise<string>;
  readonly readdir: (dir: string) => Promise<readonly DirEntry[]>;
}

export interface FeatureSource {
  readonly path: string;
  readonly source: string;
}

export interface Corpus {
  readonly scripts: readonly string[];
  readonly features: readonly FeatureSource[];
}

export interface Report {
  readonly findings: readonly string[];
  readonly features: number;
  readonly scenarios: number;
  readonly proofs: number;
}

interface Scenario {
  readonly declaration: string;
  hasWhen: boolean;
  hasThen: boolean;
}

interface Proof {
  readonly path: string;
  readonly line: number;
  readonly target: string;
  readonly scenario: string;
}

interface References {
  readonly scenarios: readonly string[];
  readonly proofs: readonly Proof[];
  readonly findings: readonly string[];
}

function linesOf(source: string): string[] {
  return source.split(/\r\n|\r|\n/u);
}

function missingStepFindings(path: string, scenario: Readonly<Scenario>): string[] {
  return [
    ...(scenario.hasWhen ? [] : [`${path}: ${scenario.declaration} requires a When step.`]),
    ...(scenario.hasThen ? [] : [`${path}: ${scenario.declaration} requires a Then step.`]),
  ];
}

// The shape rule: every scenario has a When and a Then step, and the file has a Feature line and a scenario.
function validateFeatureShape(path: string, source: string): string[] {
  const findings: string[] = [];
  let hasFeature = false;
  let scenarios = 0;
  let insideDocString = false;
  let current: Scenario | undefined;
  for (const line of linesOf(source)) {
    const trimmed = line.trim();
    if (trimmed.startsWith('"""') || trimmed.startsWith("```")) {
      insideDocString = !insideDocString;
    } else if (insideDocString || trimmed.startsWith("#")) {
      // A doc string body or a comment line carries no step.
    } else if (/^feature:/iu.test(trimmed)) {
      hasFeature = true;
    } else if (SCENARIO_LINE.test(trimmed)) {
      if (current !== undefined) {
        findings.push(...missingStepFindings(path, current));
      }
      scenarios += 1;
      current = { declaration: trimmed, hasThen: false, hasWhen: false };
    } else if (current !== undefined && /^when /iu.test(trimmed)) {
      current.hasWhen = true;
    } else if (current !== undefined && /^then /iu.test(trimmed)) {
      current.hasThen = true;
    }
  }
  if (current !== undefined) {
    findings.push(...missingStepFindings(path, current));
  }
  if (!hasFeature) {
    findings.push(`${path}: missing Feature: declaration.`);
  }
  if (scenarios === 0) {
    findings.push(`${path}: feature must contain at least one scenario.`);
  }
  return findings;
}

// The tag rule: a forbidden tag on any line of tags is a finding, wherever the line sits.
function forbiddenTagFindings(path: string, source: string): string[] {
  return linesOf(source).flatMap((line, index) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("@")) {
      return [];
    }
    return trimmed
      .split(/\s+/u)
      .filter((part) => part.startsWith("@") && FORBIDDEN_TAGS.has(part.slice(1)))
      .map((part) => `${path}:${index + 1}: ${part} is forbidden; use only canonical exemption tags.`);
  });
}

// Collects the scenario names a file declares and the exemption proofs it cites, and flags malformed proofs.
function inspectReferences(path: string, source: string): References {
  const scenarios: string[] = [];
  const proofs: Proof[] = [];
  const findings: string[] = [];
  for (const [index, line] of linesOf(source).entries()) {
    const trimmed = line.trim();
    const declared = SCENARIO_NAME.exec(trimmed);
    if (declared !== null) {
      scenarios.push(declared.groups?.name ?? "");
    }
    if (!trimmed.startsWith("# Exemption(")) {
      continue;
    }
    const location = `${path}:${index + 1}`;
    const exemption = EXEMPTION.exec(trimmed);
    if (exemption === null) {
      findings.push(`${location}: exemption comment must end with '; alternative-proof: <npm script> / <scenario>'.`);
      continue;
    }
    const proof = PROOF.exec(exemption.groups?.proof ?? "");
    if (proof === null) {
      findings.push(`${location}: alternative-proof must name a pnpm script and a scenario after ' / '.`);
      continue;
    }
    proofs.push({
      line: index + 1,
      path,
      scenario: proof.groups?.scenario ?? "",
      target: proof.groups?.target ?? "",
    });
  }
  return { findings, proofs, scenarios };
}

// The reference rule: each proof names a pnpm script in package.json and a scenario some feature file declares.
function proofFindings(proofs: readonly Proof[], scripts: readonly string[], scenarios: readonly string[]): string[] {
  return proofs.flatMap((proof) => {
    const location = `${proof.path}:${proof.line}`;
    const findings: string[] = [];
    if (!scripts.includes(proof.target)) {
      findings.push(`${location}: alternative-proof target ${proof.target} does not exist.`);
    }
    if (!scenarios.includes(proof.scenario)) {
      findings.push(`${location}: alternative-proof scenario ${proof.scenario} does not exist.`);
    }
    return findings;
  });
}

export function checkBehaviourRules(corpus: Corpus): Report {
  const references = corpus.features.map((feature) => inspectReferences(feature.path, feature.source));
  const scenarioNames = new Set(references.flatMap((reference) => reference.scenarios));
  const proofs = references.flatMap((reference) => reference.proofs);
  const findings = [
    ...(corpus.features.length === 0 ? [`${FEATURE_DIR}: no feature files found.`] : []),
    ...corpus.features.flatMap((feature) => [
      ...validateFeatureShape(feature.path, feature.source),
      ...forbiddenTagFindings(feature.path, feature.source),
    ]),
    ...references.flatMap((reference) => reference.findings),
    ...proofFindings(proofs, corpus.scripts, [...scenarioNames]),
  ];
  return {
    features: corpus.features.length,
    findings,
    proofs: proofs.length,
    scenarios: references.reduce((total, reference) => total + reference.scenarios.length, 0),
  };
}

// The script names that package.json declares; a file without a scripts object declares none.
function scriptNames(source: string): string[] {
  const manifest: unknown = JSON.parse(source);
  if (typeof manifest !== "object" || manifest === null || !("scripts" in manifest)) {
    return [];
  }
  const { scripts } = manifest;
  return typeof scripts === "object" && scripts !== null ? Object.keys(scripts) : [];
}

// Every .feature file below the directory, at any depth, in path order.
async function listFeatures(io: CorpusIO, dir: string): Promise<string[]> {
  const entries = await io.readdir(dir);
  const found = await Promise.all(
    entries.map(async (entry): Promise<string[]> => {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        return listFeatures(io, path);
      }
      return entry.isFile() && entry.name.endsWith(".feature") ? [path] : [];
    }),
  );
  return found.flat().toSorted();
}

export async function loadCorpus(io: CorpusIO): Promise<Corpus> {
  const scripts = scriptNames(await io.readText("package.json"));
  const paths = await listFeatures(io, FEATURE_DIR);
  const features = await Promise.all(paths.map(async (path) => ({ path, source: await io.readText(path) })));
  return { features, scripts };
}
