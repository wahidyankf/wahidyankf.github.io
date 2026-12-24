import { vi } from "vitest";

/**
 * Imports a script module the way the shell runs it: with process.argv naming the script, so its entry-point guard
 * runs the body. Restores argv and the exit code afterwards, and returns the exit code the body set.
 *
 * @param {string} scriptPath - The absolute path of the script module.
 * @param {readonly string[]} args - The arguments after the script name.
 * @returns {Promise<typeof process.exitCode>} The exit code the entry point set.
 */
export async function runScriptAsEntryPoint(
  scriptPath: string,
  args: readonly string[],
): Promise<typeof process.exitCode> {
  const savedArgv = process.argv;
  const savedExitCode = process.exitCode;
  process.argv = [process.execPath, scriptPath, ...args];
  process.exitCode = undefined;
  try {
    vi.resetModules();
    await import(scriptPath);
    return process.exitCode;
  } finally {
    process.argv = savedArgv;
    process.exitCode = savedExitCode;
  }
}
