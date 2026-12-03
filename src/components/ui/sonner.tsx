"use client";

import { useSyncExternalStore } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { getIsDark, subscribeToTheme } from "@/lib/theme";

// Toasts take the current theme's tokens and follow its light or dark mode.
// A Toaster with an `id` shows only toasts sent with the same `toasterId`; the one
// without an id shows all the others (auth and rate-limit toasts).
export function Toaster(props: ToasterProps) {
  const isDark = useSyncExternalStore(subscribeToTheme, getIsDark, () => true);

  return (
    <Sonner
      theme={isDark ? "dark" : "light"}
      position="top-right"
      closeButton
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}
