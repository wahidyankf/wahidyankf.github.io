/**
 * The entries of a record in a fixed display order. A list that the page shows in a set order names that order here,
 * because object keys are written in sorted order. Keys the order does not name follow in their own order, so no entry
 * is dropped.
 *
 * @param {Readonly<Record<string, string>>} record The record whose entries are shown.
 * @param {readonly string[]} order The keys in the order they are shown.
 * @returns {[string, string][]} Each present entry once, in display order.
 */
export const orderedEntries = (
  record: Readonly<Record<string, string>>,
  order: readonly string[],
): [string, string][] => {
  const entryOf = (key: string): [string, string][] => {
    const value = record[key];
    return value === undefined ? [] : [[key, value]];
  };
  const unnamed = Object.keys(record).filter((key) => !order.includes(key));
  return [...order.flatMap((key) => entryOf(key)), ...unnamed.flatMap((key) => entryOf(key))];
};
