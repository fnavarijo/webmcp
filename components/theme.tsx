"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { readPref, THEME_KEY, writePref } from "@/lib/prefs";
import { DARK_QUERY } from "@/lib/theme-script";
import { iconButton } from "./ui";

type Theme = "light" | "dark";

const THEME_EVENT = "kanban:theme-change";

function currentTheme(): Theme {
  const stored = readPref(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

/**
 * Keeps <html data-theme> correct after the inline head script
 * (lib/theme-script.ts): on toggles, system changes, changes from another tab,
 * and React's dev-mode remount, which resets attributes it does not manage.
 */
export function ThemeSync() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme);
  useLayoutEffect(() => {
    // Read the live value rather than `theme`: during hydration the hook still
    // reports the server default.
    document.documentElement.setAttribute("data-theme", currentTheme());
  }, [theme]);
  return null;
}

export function ThemeToggle() {
  function toggle() {
    writePref(THEME_KEY, currentTheme() === "dark" ? "light" : "dark");
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  // Both icons render and CSS picks one, so the right icon shows before hydration.
  return (
    <button type="button" onClick={toggle} className={iconButton} aria-label="Toggle light or dark theme">
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
    </button>
  );
}
