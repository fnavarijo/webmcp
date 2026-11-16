import { THEME_KEY } from "./prefs";

export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Inlined in <head> by the root layout so the theme is set before first paint:
 * the stored override wins, otherwise the system setting. Must stay in sync
 * with `currentTheme` in components/theme.tsx.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t!=="light"&&t!=="dark")t=matchMedia(${JSON.stringify(DARK_QUERY)}).matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
