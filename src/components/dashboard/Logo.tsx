// The "DS" mark and the app name; very narrow screens show only the mark.
export default function Logo() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
        DS
      </div>
      <span className="heading text-lg max-[22.5rem]:sr-only">DevStash</span>
    </div>
  );
}
