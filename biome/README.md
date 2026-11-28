# Biome Configuration

Biome reads `biome.json` at the repository root. This directory holds the GritQL plugins that file loads.

The hermetic rule for unit-level tests (contract C21) uses two mechanisms. `biome.json` enables `noRestrictedImports`,

`noRestrictedGlobals`, and `noJsRestrictedProperties` for unit-level files, which covers the banned imports, globals,

and property reads. `plugins/no-clock-new-date.grit` bans `new Date()` with no arguments, because no built-in rule

expresses an argument count.

Unit-level files are `src/**/*.unit.test.{ts,tsx}`, `src/test/**`, and `tests/bdd/**`. A `tests/bdd/**/*.steps.ts`

binding may call `process.cwd()` to locate its committed feature file. No other process member is allowed there.
