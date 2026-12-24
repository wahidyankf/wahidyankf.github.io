// The highest TCP port number, which a listening socket can bind.
const MAX_TCP_PORT = 65_535;

/**
 * Chooses the port the local dev server and the static server listen on. Only WAHIDYANKF_WWW_PORT counts: a generic
 * PORT that a shell or host sets for another tool must never move this site. A value that is not a whole number from
 * 1 to 65535 is treated as unset, so the caller's documented default applies.
 *
 * @param {Readonly<Record<string, string | undefined>>} env - The environment to read the port from.
 * @param {number} fallback - The port to use when WAHIDYANKF_WWW_PORT names no usable port.
 * @returns {number} The port to listen on.
 */
export function resolvePort(env: Readonly<Record<string, string | undefined>>, fallback: number): number {
  const raw = env.WAHIDYANKF_WWW_PORT;
  if (raw === undefined || !/^\d+$/u.test(raw)) {
    return fallback;
  }
  const port = Number(raw);
  return port >= 1 && port <= MAX_TCP_PORT ? port : fallback;
}
