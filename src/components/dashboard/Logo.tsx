// The "DS" mark and the app name; very narrow screens show only the mark.
export default function Logo() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      {/* Capped, so themes with large corners don't turn the mark into a circle. */}
      <div className="flex size-8 items-center justify-center rounded-[min(var(--radius),0.625rem)] bg-primary text-sm font-bold text-primary-foreground">
        DS
      </div>
      <span className="heading text-lg max-[22.5rem]:sr-only">DevStash</span>
    </div>
  );
}
