"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { ReactElement } from "react";
import { Moon, Sun } from "lucide-react";

// The size of the sun and moon icons, in pixels.
const ICON_SIZE = 24;

interface ThemeToggleProps {
  readonly className?: string;
}

// Fired after a toggle stores a new theme. The storage event reaches other windows only, so this event covers this one.
const THEME_CHANGE = "theme-change";

// Calls onChange when the stored theme changes, in this window or in another one.
function subscribeToTheme(onChange: () => void): () => void {
  globalThis.addEventListener("storage", onChange);
  globalThis.addEventListener(THEME_CHANGE, onChange);
  return () => {
    globalThis.removeEventListener("storage", onChange);
    globalThis.removeEventListener(THEME_CHANGE, onChange);
  };
}

// The stored theme is dark unless it is light.
const readIsDark = (): boolean => localStorage.getItem("theme") !== "light";

// The server renders the dark theme, which matches the first render before the stored theme is read.
const serverIsDark = (): boolean => true;

export const ThemeToggle = ({
  className = "rounded-full bg-yellow-400 p-2 text-gray-900 transition-colors duration-200 hover:bg-yellow-300",
}: ThemeToggleProps): ReactElement => {
  const isDark = useSyncExternalStore(subscribeToTheme, readIsDark, serverIsDark);

  useEffect(() => {
    document.documentElement.classList.toggle("light-theme", !isDark);
  }, [isDark]);

  const toggleTheme = (): void => {
    localStorage.setItem("theme", isDark ? "light" : "dark");
    globalThis.dispatchEvent(new Event(THEME_CHANGE));
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={className}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      {isDark ? <Sun size={ICON_SIZE} /> : <Moon size={ICON_SIZE} />}
    </button>
  );
};
