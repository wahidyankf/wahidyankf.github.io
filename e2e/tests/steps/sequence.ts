// Runs a step for each item in turn, so each step waits for the one before it.
export async function inSequence(items: readonly string[], step: (item: string) => Promise<void>): Promise<void> {
  const first = items.at(0);
  if (first === undefined) {
    return;
  }
  await step(first);
  await inSequence(items.slice(1), step);
}
