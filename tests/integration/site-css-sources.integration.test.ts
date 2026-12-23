import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

// Tailwind reads class names from every file Git does not ignore. The coding-agent surface is prose and tooling, so it
// must not change the CSS the site ships.
const AGENT_SURFACE = [
  ".agents",
  ".claude",
  ".codex",
  ".commandcode",
  ".muse",
  ".opencode",
  ".pi",
  "agents",
  "repo-governance",
];

describe("site stylesheet class sources", () => {
  it.each(AGENT_SURFACE)("takes no class from %s", async (directory) => {
    const styles = await readFile("src/styles.css", "utf-8");
    expect(styles).toContain(`@source not "../${directory}";`);
  });
});
