import { present } from "@/test/narrow";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { registry } from "@scripts/gates/registry.ts";

// The text of the js-typecheck entry in repo-config.yml, from its id line to the next top-level key or entry.
const declaredEntry = (): string => {
  const text = readFileSync("repo-config.yml", "utf-8");
  const start = text.indexOf("- id: js-typecheck");
  if (start === -1) {
    return "";
  }
  const rest = text.slice(start + 1);
  const next = rest.search(/\n {4}- id: |\n[a-z]/u);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
};

const registryEntry = (): (typeof registry.entries)[number] | undefined =>
  registry.entries.find((candidate) => candidate.id === "js-typecheck");

describe("js-typecheck gate declaration", () => {
  it("runs in repo-config.yml the same command the pull-request registry runs", () => {
    const entry = declaredEntry();
    const executable = /executable: (?<executable>\S+)/u.exec(entry)?.groups?.executable;
    const argv = [...entry.matchAll(/- literal: (?<literal>\S+)/gu)].map((match) => match.groups?.literal);
    expect([executable, ...argv]).toEqual([...present(registryEntry(), "the registry has no js-typecheck entry").argv]);
  });

  it("names the pull-request surface in repo-config.yml and in the registry", () => {
    expect(declaredEntry()).toMatch(/run-on:\n {8}pull-request:/u);
    expect(registryEntry()?.surfaces).toEqual(["pull-request"]);
  });
});
