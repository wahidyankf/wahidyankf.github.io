"use client";

import { useState, useEffect } from "react";
import type { ReactElement } from "react";
import { Moon, Sun } from "lucide-react";

// The size of the sun and moon icons, in pixels.
const ICON_SIZE = 24;

interface ThemeToggleProps {
  readonly className?: string;
}

export const ThemeToggle = ({
  className = "rounded-full bg-yellow-400 p-2 text-gray-900 transition-colors duration-200 hover:bg-yellow-300",
}: ThemeToggleProps): ReactElement => {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const theme = localStorage.getItem("theme");
    setIsDark(theme !== "light");
    document.documentElement.classList.toggle("light-theme", theme === "light");
  }, []);

  const toggleTheme = (): void => {
    const newTheme = isDark ? "light" : "dark";
    setIsDark(!isDark);
    localStorage.setItem("theme", newTheme);
    document.documentElement.classList.toggle("light-theme");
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
