import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// `react()` compiles the JSX every component test and step file renders, and
// `tsconfigPaths()` resolves the `@/features/...` specifiers they import. A
// project missing either fails to load its own subject, so all three below
// carry this list rather than inheriting it — Vitest projects do not inherit
// plugins from the root config.
const sharedPlugins = [react(), tsconfigPaths()];

// Vitest's 5s default is measured from when a test starts, not from when its
// worker is ready, so the first test in a file absorbs that file's jsdom setup
// and module import alongside its own work. Rendering `CvContent` — the whole
// CV in one component — under the contention of a full parallel run crossed 5s
// intermittently: green in isolation, red roughly one run in four. A flaky gate
// is worse than a slow one, and this raises the limit rather than narrowing the
// test, because the render being measured is the behaviour under test.
//
// Spelled on each project below rather than once at the root, for the same
// reason `sharedPlugins` is: a project's own `test` block is what the project
// runs with, and relying on inheritance here would leave the fix in place only
// where it happened to reach.
const TEST_TIMEOUT_MS = 20_000;

export default defineConfig({
  plugins: sharedPlugins,
  test: {
    coverage: {
      exclude: [
        // Category: non-production test support (contract C15). The Vitest setup files and doubles under src/test.
        "src/test/**",
        // Category: declarative configuration (contract C15). Stylesheets hold no executable statements, so v8 cannot
        // measure them, and the stack's own build verifies them.
        "**/*.css",
        // Category: vendored checker (contract C15). The JavaScript toolchain checker and its test have their own gate.
        "scripts/check-js-toolchain.mjs",
        "scripts/check-js-toolchain.test.mjs",
      ],
      // Vitest 4 reports only the files a test actually covered. Naming the
      // denominator explicitly is what makes an untested module count against
      // the 99% floor instead of vanishing from the report; without it the
      // gate measures what happened to be imported.
      include: ["src/**", "scripts/**/*.{ts,mjs}"],
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      // The 99% floor for unit scope, for lines and statements (`test:coverage:unit` runs the `unit` and
      // `behaviour-unit` projects against this denominator). Kept here so every coverage run enforces it, not only the
      // package script that repeats the lines floor as a CLI flag. Functions and branches carry no floor: the contract sets
      // none for them.
      thresholds: {
        lines: 99,
        statements: 99,
      },
    },
    passWithNoTests: true,
    projects: [
      {
        plugins: sharedPlugins,
        test: {
          environment: "jsdom",
          exclude: ["node_modules"],
          // Every unit test asserts, so a test whose expect calls never run fails. Step files cannot take this: their
          // Given and When steps assert nothing.
          expect: { requireAssertions: true },
          include: ["src/**/*.unit.test.{ts,tsx}", "scripts/**/*.unit.test.ts"],
          name: "unit",
          setupFiles: ["./src/test/setup.ts"],
          testTimeout: TEST_TIMEOUT_MS,
        },
      },
      {
        plugins: sharedPlugins,
        test: {
          environment: "jsdom",
          exclude: ["node_modules"],
          include: ["tests/bdd/**/*.{ts,tsx}"],
          name: "behaviour-unit",
          setupFiles: ["./src/test/behaviour-setup.ts"],
          testTimeout: TEST_TIMEOUT_MS,
        },
      },
      {
        // No setup file here. Its `@testing-library/jest-dom/vitest` matchers
        // and `afterEach(cleanup)` act on a DOM, and this project runs under
        // `node` against the real filesystem.
        plugins: sharedPlugins,
        test: {
          environment: "node",
          exclude: ["node_modules"],
          include: ["tests/integration/**/*.{ts,tsx}"],
          name: "integration",
          testTimeout: TEST_TIMEOUT_MS,
        },
      },
    ],
    testTimeout: TEST_TIMEOUT_MS,
  },
});
