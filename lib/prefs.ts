/**
 * Small per-browser preferences. They live in localStorage rather than the
 * database, and every access tolerates storage being unavailable.
 */

export const THEME_KEY = "kanban:theme";
const LAST_PROJECT_KEY = "kanban:last-project";

export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Preferences are a convenience; the app works without them.
  }
}

export const getLastProjectId = () => readPref(LAST_PROJECT_KEY);
export const setLastProjectId = (id: string | null) => writePref(LAST_PROJECT_KEY, id);
