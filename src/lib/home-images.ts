// The home page's picture slots. Files go in public/home/, named after the slot
// (see context/home-images.md). A slot without a file shows a placeholder.
export const HOME_IMAGES = {
  hero: { width: 1200, height: 1000 },
  snippets: { width: 1000, height: 750 },
  prompts: { width: 1000, height: 750 },
  collections: { width: 1000, height: 750 },
  themes: { width: 1000, height: 750 },
  closing: { width: 1600, height: 700 },
} as const;

export type HomeImageName = keyof typeof HOME_IMAGES;

// In order of preference when a slot has more than one file.
const EXTENSIONS = ["svg", "webp", "png"];

// The URL of a slot's file, or null when there is none yet.
export function findHomeImage(name: HomeImageName, exists: (file: string) => boolean) {
  const file = EXTENSIONS.map((extension) => `${name}.${extension}`).find(exists);
  return file ? `/home/${file}` : null;
}

// An SVG marked `data-themed` on its root tag is placed in the page itself, so
// the theme's colors and fonts reach it. Inline SVG can run code, so the mark is
// only for artwork made for this app.
export function isThemedSvg(markup: string) {
  return /^<svg\b[^>]*\sdata-themed[\s=>]/.test(markup.trimStart());
}
