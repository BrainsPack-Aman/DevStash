"use client";

import { useEffect } from "react";

import { cacheLastIcon } from "@/lib/icon-cache";
import { LOGO_BOX, LOGO_LINES, LOGO_VIEW } from "@/lib/logo-mark";
import { subscribeToTheme } from "@/lib/theme";

const SIZE = 64;
// Tabs are tiny, so the corners are rounder and the mark larger than in the header.
const CORNER = 170;
const MARK_SCALE = 1.18;

// A PNG data URL of the logo in the given colors.
function drawIcon(tile: string, mark: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const { x, y, size } = LOGO_VIEW;
  context.scale(SIZE / size, SIZE / size);
  context.translate(-x, -y);
  context.fillStyle = tile;
  context.beginPath();
  context.roundRect(x, y, size, size, CORNER);
  context.fill();

  // Enlarge the mark around the tile's center.
  context.translate(x + size / 2, y + size / 2);
  context.scale(MARK_SCALE, MARK_SCALE);
  context.translate(-(x + size / 2), -(y + size / 2));
  context.fillStyle = context.strokeStyle = mark;
  context.fill(new Path2D(LOGO_BOX));
  context.lineWidth = 60;
  context.lineCap = context.lineJoin = "round";
  context.stroke(new Path2D(LOGO_LINES));
  return canvas.toDataURL("image/png");
}

// Most calls to showThemeIcon find the same colors, so the last icon is reused.
const getIcon = cacheLastIcon(drawIcon);

function showThemeIcon() {
  const style = getComputedStyle(document.documentElement);
  const href = getIcon(
    style.getPropertyValue("--highlight"),
    style.getPropertyValue("--highlight-foreground"),
  );
  if (!href) return;

  // Change the links Next added instead of replacing them, which React owns.
  for (const link of document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')) {
    if (link.href === href) continue;
    link.type = "image/png";
    link.setAttribute("sizes", `${SIZE}x${SIZE}`);
    link.href = href;
  }
}

// Colors the browser tab icon to match the current theme and mode.
export default function ThemeIcon() {
  useEffect(() => {
    showThemeIcon();
    const stopFollowingTheme = subscribeToTheme(showThemeIcon);
    // Next can add its icon links again when the page changes.
    const head = new MutationObserver(showThemeIcon);
    head.observe(document.head, { childList: true });
    return () => {
      stopFollowingTheme();
      head.disconnect();
    };
  }, []);

  return null;
}
