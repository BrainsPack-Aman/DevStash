import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME_ID,
  getIsDark,
  getThemeId,
  restoreTheme,
  selectMode,
  selectTheme,
  THEME_INIT_SCRIPT,
  watchSystemMode,
} from "@/lib/theme";

// Just enough of a browser for the theme code: storage, <html> and the device setting.
function stubBrowser({ deviceDark = false, stored = {} as Record<string, string> } = {}) {
  const storage = new Map(Object.entries(stored));
  const classes = new Set<string>();
  const dataset: Record<string, string> = { theme: DEFAULT_THEME_ID };
  const listeners = new Set<() => void>();
  const device = { dark: deviceDark };
  const matchMedia = () => ({
    get matches() {
      return device.dark;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  });

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal("document", {
    documentElement: {
      dataset,
      setAttribute: (_: string, value: string) => {
        dataset.theme = value;
      },
      removeAttribute: () => {
        delete dataset.theme;
      },
      classList: {
        contains: (name: string) => classes.has(name),
        toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
      },
    },
  });
  vi.stubGlobal("matchMedia", matchMedia);
  vi.stubGlobal("window", { matchMedia });

  return {
    storage,
    switchDevice(dark: boolean) {
      device.dark = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

const runInitScript = () => new Function(THEME_INIT_SCRIPT)();

afterEach(() => vi.unstubAllGlobals());

describe.each([
  ["the init script", runInitScript],
  ["restoreTheme", restoreTheme],
])("%s", (_, apply) => {
  it("starts on Lime, in the device's mode", () => {
    stubBrowser({ deviceDark: true });
    apply();
    expect([getThemeId(), getIsDark()]).toEqual(["lime", true]);

    stubBrowser({ deviceDark: false });
    apply();
    expect([getThemeId(), getIsDark()]).toEqual(["lime", false]);
  });

  it("applies a stored theme and follows the device without a stored mode", () => {
    stubBrowser({ deviceDark: true, stored: { "color-theme": "claude" } });
    apply();
    expect([getThemeId(), getIsDark()]).toEqual(["claude", true]);
  });

  it("prefers the stored mode to the device", () => {
    stubBrowser({
      deviceDark: true,
      stored: { "color-theme": "nord", "theme-mode-nord": "light" },
    });
    apply();
    expect([getThemeId(), getIsDark()]).toEqual(["nord", false]);
  });

  it("keeps Classic when it was picked", () => {
    stubBrowser({ stored: { "color-theme": "default", theme: "dark" } });
    apply();
    expect([getThemeId(), getIsDark()]).toEqual(["default", true]);
  });

  it("falls back to Lime for a theme that no longer exists", () => {
    stubBrowser({ stored: { "color-theme": "gone" } });
    apply();
    expect(getThemeId()).toBe("lime");
  });
});

describe("choosing", () => {
  let browser: ReturnType<typeof stubBrowser>;
  beforeEach(() => {
    browser = stubBrowser();
  });

  it("remembers the theme, Classic included", () => {
    selectTheme("default");

    expect(browser.storage.get("color-theme")).toBe("default");
    expect(getThemeId()).toBe("default");
  });

  it("follows the device while no mode is picked", () => {
    const stop = watchSystemMode();
    browser.switchDevice(true);
    expect(getIsDark()).toBe(true);

    stop();
    browser.switchDevice(false);
    expect(getIsDark()).toBe(true);
  });

  it("ignores the device once a mode is picked", () => {
    watchSystemMode();
    selectMode(false);
    browser.switchDevice(true);

    expect(getIsDark()).toBe(false);
  });
});
