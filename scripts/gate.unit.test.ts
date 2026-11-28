import { describe, expect, it } from "vitest";
import { system } from "./gate.ts";

describe("gate runner shell", () => {
  it("loads a registry through the module loader it was given", async () => {
    const { registry } = await system.importModule("./gates/registry.ts");
    expect(registry.surfaces).toContain("pull-request");
  });

  it("writes gate output and errors to the console", () => {
    expect(system.stdout).toBe(console.log);
    expect(system.stderr).toBe(console.error);
  });
});
