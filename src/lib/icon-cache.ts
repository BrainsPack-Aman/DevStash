type DrawIcon = (tile: string, mark: string) => string | null;

// Wraps an icon drawing function so it runs only when the colors differ from the
// last icon drawn. A failed drawing (null) is tried again on the next call.
export function cacheLastIcon(draw: DrawIcon): DrawIcon {
  let last: { tile: string; mark: string; href: string } | null = null;

  return (tile, mark) => {
    if (last && last.tile === tile && last.mark === mark) return last.href;

    const href = draw(tile, mark);
    last = href === null ? null : { tile, mark, href };
    return href;
  };
}
