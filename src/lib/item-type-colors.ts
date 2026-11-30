import type { CSSProperties } from "react";

// Item type colors are data. Pass one in as a variable for the `text-item`
// utility, which adjusts it to stay readable in the current theme.
export function itemColorVar(color: string) {
  return { "--item-color": color } as CSSProperties;
}

// `itemColorVar` plus a pale background of the same color (about 12% opacity).
// The color must be a six-digit hex value.
export function itemTintStyle(color: string): CSSProperties {
  return { ...itemColorVar(color), backgroundColor: `${color}1f` };
}
