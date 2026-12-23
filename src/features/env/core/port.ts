/**
 * Chooses the port the local dev server and the static server listen on. Only WAHIDYANKF_WWW_PORT counts: a generic
 * PORT that a shell or host sets for another tool must never move this site. A value that is not a whole number from
 * 1 to 65535 is treated as unset, so the caller's documented default applies.
 */
export function resolvePort(env: Readonly<Record<string, string | undefined>>, fallback: number): number {
  const raw = env.WAHIDYANKF_WWW_PORT;
  if (raw === undefined || !/^\d+$/u.test(raw)) {
    return fallback;
  }
  const port = Number(raw);
  return port >= 1 && port <= 65_535 ? port : fallback;
}
