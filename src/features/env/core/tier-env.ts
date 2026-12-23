/**
 * Loads exactly one `.env.<tier>` file per the repo-wide `APP_ENV` tier convention, selected by
 * `APP_ENV` (default `"local"`). The application wires `loadTierEnv()` as the very first
 * statement of its composition root — `vite.config.ts`'s first import, before `./env.ts`. This
 * module never calls itself on import: a module that auto-loaded its own tier file would compete
 * silently with the composition root's explicit call, and which one won would depend on import
 * order rather than on anything written down.
 *
 * This module also owns one guard Vite itself doesn't provide: Vite's own env loader
 * auto-loads a bare `.env`, and in a production build also `.env.production`, IN ADDITION to
 * whatever tier file an app loads explicitly. Left unchecked, that silent extra file would
 * violate rule 2 below, so `loadTierEnv` throws if any stray file exists beside the tier file
 * at a non-local tier (the "local" exemption is explained on `assertNoStrayEnvFile` below).
 *
 * `.env.local` is the sharpest of the three stray filenames: Vite auto-loads it in EVERY mode,
 * not just production, and that auto-load runs before `vite.config.ts` is even evaluated — so
 * its values are already in `process.env` by the time a consuming app's `loadTierEnv()` call
 * (with `override: false`) runs, silently winning over an explicit `.env.stag`/`.env.prod`
 * with no error. A developer testing a non-local tier locally (exactly the scenario this guard
 * protects) always has a `.env.local` on disk.
 *
 * The five loader rules:
 *   1. Tier selector    — read APP_ENV; unset means "local".
 *   2. One file         — load .env.$APP_ENV and no other tier file.
 *   3. Process env wins — a variable already present in the process environment is never
 *                         replaced by a file value.
 *   4. Missing file is not an error — absence is the normal CI case.
 *   5. Fail loudly on required-but-absent config, not on the missing file itself — that's each
 *      app's own validation layer's job (this module's own `./env.ts`), unchanged by this module.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const DEFAULT_TIER = "local";

/** Files Vite auto-loads that must never coexist with an explicit non-local tier file. */
const STRAY_ENV_FILENAMES = [".env", ".env.production", ".env.local"] as const;

/** A `process.env`-shaped record: every entry is a string or absent. */
export type EnvRecord = Record<string, string | undefined>;

/**
 * Reads `APP_ENV` from `env`, defaulting to "local" (rule 1).
 *
 * @param {Readonly<EnvRecord>} env - The record to read `APP_ENV` from.
 * @returns {string} The selected tier name.
 */
export function resolveTier(env: Readonly<EnvRecord>): string {
  const tier = env.APP_ENV;
  return tier !== undefined && tier.length > 0 ? tier : DEFAULT_TIER;
}

/**
 * Builds the absolute path to `tier`'s env file inside `appDir` (rule 2 — "one file").
 *
 * @param {string} tier - The tier name, such as "stag".
 * @param {string} appDir - The directory that holds the tier files.
 * @returns {string} The path of `.env.<tier>` inside `appDir`.
 */
export function tierEnvFilePath(tier: string, appDir: string): string {
  return path.join(appDir, `.env.${tier}`);
}

/**
 * Throws if a stray auto-loaded env file sits beside the tier file at a non-local tier. Skipped
 * at "local": Vite auto-loading a bare `.env` alongside an explicit `.env.local` tier file is
 * the one case this convention treats as safe, since local development is never a deploy target.
 *
 * @param {string} tier - The selected tier.
 * @param {string} appDir - The directory that holds the tier files.
 * @param {(filePath: string) => boolean} fileExists - Reports whether a file exists.
 */
function assertNoStrayEnvFile(tier: string, appDir: string, fileExists: (filePath: string) => boolean): void {
  if (tier === DEFAULT_TIER) {
    return;
  }

  for (const strayFilename of STRAY_ENV_FILENAMES) {
    if (fileExists(path.join(appDir, strayFilename))) {
      throw new Error(
        `env-loader: found stray auto-loaded env file "${strayFilename}" beside the tier file for ` +
          `APP_ENV="${tier}". Vite auto-loads "${strayFilename}" in addition to the explicit ` +
          `tier file, which breaks the "one file per tier" contract. Move its contents into ` +
          `".env.${tier}" and delete "${strayFilename}".`,
      );
    }
  }
}

export interface LoadTierEnvOptions {
  /** Directory containing the tier files. Defaults to `process.cwd()`. */
  readonly appDir?: string;
  /** The process-env-like record to read `APP_ENV` from and to check for set keys. Defaults to `process.env`. */
  readonly env?: Readonly<EnvRecord>;
  /** Injectable file-existence seam for boundary-valid unit tests. */
  readonly fileExists?: (filePath: string) => boolean;
  /** Injectable file-reading seam for boundary-valid unit tests: returns the values the file defines. */
  readonly loadFile?: (filePath: string) => Readonly<Record<string, string>>;
}

// Reads the values one tier file defines. dotenv reports a missing file through its result and never throws, so an
// absent file defines no values (rule 4).
function readTierFile(envFilePath: string): Readonly<Record<string, string>> {
  const values: Record<string, string> = {};
  dotenv.config({ path: envFilePath, override: false, processEnv: values });
  return values;
}

/**
 * Returns the values that the current tier's `.env.<tier>` file adds to `options.env` (default `process.env`),
 * implementing rules 1-4 above. The function does not change the record: the caller assigns the result, as in
 * `Object.assign(process.env, loadTierEnv())`. Call this explicitly from your own app's composition root — this
 * module never calls it on import.
 *
 * @param {LoadTierEnvOptions} [options] - Where the tier files are, the record to check, and the file seams.
 * @returns {Readonly<Record<string, string>>} The values to add. A key the record already sets is never among them.
 */
export function loadTierEnv(options: LoadTierEnvOptions = {}): Readonly<Record<string, string>> {
  const appDir = options.appDir ?? process.cwd();
  const env: Readonly<EnvRecord> = options.env ?? process.env;
  const tier = resolveTier(env);
  const fileExists = options.fileExists ?? existsSync;

  assertNoStrayEnvFile(tier, appDir, fileExists);

  // Rule 3 ("process env wins"): a key that the record already carries, even with an undefined value, is never
  // returned, so the file's value only fills keys that are unset. This is the `override: false` behaviour of dotenv.
  const envFilePath = tierEnvFilePath(tier, appDir);
  const fileValues = options.loadFile ? options.loadFile(envFilePath) : readTierFile(envFilePath);
  return Object.fromEntries(Object.entries(fileValues).filter(([key]) => !Object.hasOwn(env, key)));
}
