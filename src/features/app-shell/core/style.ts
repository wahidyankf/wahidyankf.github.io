import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names and then resolves the Tailwind conflicts between them.
 * Order matters here: `clsx` first flattens the conditional and array forms
 * into one string, and `twMerge` then drops the earlier of any two classes
 * that set the same Tailwind property, so the last one written wins.
 *
 * @param {...ClassValue} inputs - The class values to merge.
 * @returns {string} The merged class list.
 */
export function cn(...inputs: readonly ClassValue[]): string {
  return twMerge(clsx(...inputs));
}
