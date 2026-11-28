import { cn } from "cn";

// A four-point star.
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-8 fill-current", className)}>
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12C7 11 11 7 12 0Z" />
    </svg>
  );
}

// Rings that circle slowly behind the hero image.
export function Orbits() {
  return (
    <svg
      viewBox="0 0 400 400"
      aria-hidden
      fill="none"
      stroke="currentColor"
      className="absolute inset-0 m-auto size-full animate-orbit text-foreground/25 motion-reduce:animate-none"
    >
      {[0, 60, 120].map((angle) => (
        <ellipse
          key={angle}
          cx="200"
          cy="200"
          rx="196"
          ry="78"
          transform={`rotate(${angle} 200 200)`}
        />
      ))}
      <circle cx="396" cy="200" r="4" className="fill-foreground stroke-none" />
      <circle cx="102" cy="30" r="4" className="fill-foreground stroke-none" />
    </svg>
  );
}
