# Home page images

Put the files in `public/home/`, named after the slot. A slot without a file shows a placeholder with its name.

| Slot (file name) | What it shows               | Size (px)   |
| ---------------- | --------------------------- | ----------- |
| `hero`           | Main illustration           | 1200 × 1000 |
| `snippets`       | Snippets and commands block | 1000 × 750  |
| `prompts`        | Prompts and AI block        | 1000 × 750  |
| `collections`    | Collections block           | 1000 × 750  |
| `themes`         | Themes block                | 1000 × 750  |
| `closing`        | Closing banner art          | 1600 × 700  |

- Formats: `.svg`, `.webp` or `.png` (in that order of preference if a slot has several).
- The current files are mockups of planned screens. Swap in real screenshots as the pages are built.
- They follow the current theme: an SVG with `data-themed="true"` on its root `<svg>` tag is placed in the page itself, so it can use the theme's color, font and radius tokens (`var(--card, #f3f3f3)` in a `style` attribute) and the `text-item` class. `themes.svg` keeps the colors of the four themes it shows.
- Inline SVG can run code, so add `data-themed` only to artwork made for this app. Its `id`s must be unique across all the pictures.
- Other images don't change with the theme, so check them in light and dark. Transparent backgrounds work best.
- Other sizes are fitted inside the slot without cropping.
- The images are decorative (hidden from screen readers), so don't put text in them that readers need.
- Restart or reload the dev server after adding a file; a production build must be rebuilt.
- Only use artwork you have the right to publish.
