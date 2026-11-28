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
- Transparent backgrounds work best. Images don't change color with the theme, so check them in light and dark.
- Other sizes are fitted inside the slot without cropping.
- The images are decorative (empty `alt`), so don't put text in them that readers need.
- Restart or reload the dev server after adding a file; a production build must be rebuilt.
- Only use artwork you have the right to publish.
