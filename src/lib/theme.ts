// The theme registry. To add a theme, add an entry here and a matching
// `:root[data-theme="<id>"]` token block in `src/app/themes.css`.
//
// Every theme has a light and a dark mode. The theme is `data-theme` on <html>
// (absent for "default", shown as Classic) and the mode is its `dark` class. A
// theme follows the device's light/dark setting until the user picks a mode.
export const THEMES = [
  { id: "lime", name: "Lime" },
  { id: "default", name: "Classic" },
  { id: "vercel", name: "Vercel" },
  { id: "claude", name: "Claude" },
  { id: "discord", name: "Discord" },
  { id: "dracula", name: "Dracula" },
  { id: "nord", name: "Nord" },
  { id: "monokai", name: "Monokai" },
  { id: "github", name: "GitHub" },
  { id: "midnight", name: "Midnight" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

// Shown until the user picks another theme.
export const DEFAULT_THEME_ID: ThemeId = "lime";

// localStorage keys. THEME holds the selected theme's id. Each theme remembers
// its own "light" or "dark"; Classic uses the key that predates the others.
const THEME_STORAGE_KEY = "color-theme";
const CLASSIC_MODE_STORAGE_KEY = "theme";
const MODE_STORAGE_PREFIX = "theme-mode-";

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

const modeStorageKey = (id: ThemeId) =>
  id === "default" ? CLASSIC_MODE_STORAGE_KEY : `${MODE_STORAGE_PREFIX}${id}`;

// Runs in <head> before the first paint, so the theme never flashes. The server
// renders the starting theme; this applies the stored or device choice.
export const THEME_INIT_SCRIPT = `try{var d=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){return null}},t=g("${THEME_STORAGE_KEY}");if(${JSON.stringify(THEMES.map((theme) => theme.id))}.indexOf(t)<0)t="${DEFAULT_THEME_ID}";var m=g(t==="default"?"${CLASSIC_MODE_STORAGE_KEY}":"${MODE_STORAGE_PREFIX}"+t);if(t==="default")d.removeAttribute("data-theme");else d.setAttribute("data-theme",t);d.classList.toggle("dark",m==="dark"||(m!=="light"&&matchMedia("${SYSTEM_DARK_QUERY}").matches))}catch(e){}`;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the theme still applies for this session.
  }
}

function showTheme(id: ThemeId, isDark: boolean) {
  const root = document.documentElement;
  if (id === "default") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", id);
  root.classList.toggle("dark", isDark);
}

// The mode a theme is shown in: the stored one, or the device's.
function isDarkTheme(id: ThemeId) {
  const mode = readStorage(modeStorageKey(id));
  if (mode === "dark" || mode === "light") return mode === "dark";
  return window.matchMedia(SYSTEM_DARK_QUERY).matches;
}

export function selectTheme(id: ThemeId) {
  writeStorage(THEME_STORAGE_KEY, id);
  showTheme(id, isDarkTheme(id));
}

// Puts the stored theme back on <html>. In development React can reset the
// attributes the init script set; in production this changes nothing.
export function restoreTheme() {
  const stored = readStorage(THEME_STORAGE_KEY);
  const id = THEMES.find((theme) => theme.id === stored)?.id ?? DEFAULT_THEME_ID;
  showTheme(id, isDarkTheme(id));
}

// Follows the device when it switches between light and dark.
export function watchSystemMode() {
  const query = window.matchMedia(SYSTEM_DARK_QUERY);
  const follow = () => {
    const id = getThemeId();
    showTheme(id, isDarkTheme(id));
  };
  query.addEventListener("change", follow);
  return () => query.removeEventListener("change", follow);
}

// Switches the current theme between light and dark.
export function selectMode(isDark: boolean) {
  const id = getThemeId();
  writeStorage(modeStorageKey(id), isDark ? "dark" : "light");
  showTheme(id, isDark);
}

export function getThemeId(): ThemeId {
  const id = document.documentElement.dataset.theme;
  return THEMES.find((theme) => theme.id === id)?.id ?? "default";
}

export function getIsDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

// Notifies when the theme or mode on <html> changes.
export function subscribeToTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme"],
  });
  return () => observer.disconnect();
}
