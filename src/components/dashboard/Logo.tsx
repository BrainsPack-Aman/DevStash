import { LOGO_BOX, LOGO_LINES, LOGO_VIEW } from "@/lib/logo-mark";

// The mark: code brackets dropping into a stash box, on a tile in the theme's
// accent (lime on the Lime theme).
function LogoMark() {
  const { x, y, size } = LOGO_VIEW;

  return (
    <svg viewBox={`${x} ${y} ${size} ${size}`} aria-hidden className="size-8">
      <rect x={x} y={y} width={size} height={size} rx="90" className="fill-highlight" />
      <path d={LOGO_BOX} className="fill-highlight-foreground" />
      <path
        d={LOGO_LINES}
        fill="none"
        strokeWidth="54"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-highlight-foreground"
      />
    </svg>
  );
}

// The mark and the app name; very narrow screens show only the mark.
export default function Logo() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <LogoMark />
      <span className="heading text-lg [--heading-weight:700] max-[22.5rem]:sr-only">DevStash</span>
    </div>
  );
}
