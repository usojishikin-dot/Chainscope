"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = resolvedTheme === "dark" || theme === "dark";

  // When not mounted, render a disabled button with the default "dark" icon
  // to prevent layout shift and avoid hydration mismatch.
  if (!mounted) {
    return (
      <button
        disabled
        className="shrink-0 flex items-center justify-center w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-sm opacity-70"
        aria-label="Toggle theme (loading)"
      >
        <Moon size={20} />
      </button>
    );
  }

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="shrink-0 flex items-center justify-center w-10 h-10 sm:w-[34px] sm:h-[34px] rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-all duration-200 hover:scale-105 active:scale-95 shadow-sm"
      aria-label="Toggle theme"
    >
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}
