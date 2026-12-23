/**
 * Returns a value that a test requires to be present, or throws a TypeError with the message. A test calls this rather
 * than branching on the value, so its body holds no conditional.
 *
 * @param {T | null | undefined} value - The value the test requires.
 * @param {string} message - The failure message when the value is absent.
 * @returns {T} The value, narrowed to be present.
 */
export function present<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) {
    throw new TypeError(message);
  }
  return value;
}

/**
 * Returns a value that a test requires to be an instance of a class, or throws a TypeError with the message.
 *
 * @param {unknown} value - The value the test requires.
 * @param {abstract new (...args: never[]) => T} type - The class the value must be an instance of.
 * @param {string} message - The failure message when the value is not an instance.
 * @returns {T} The value, narrowed to the class.
 */
export function instanceOf<T>(value: unknown, type: abstract new (...args: never[]) => T, message: string): T {
  if (!(value instanceof type)) {
    throw new TypeError(message);
  }
  return value;
}
