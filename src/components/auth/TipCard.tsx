"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Laugh, Lightbulb, Shuffle } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { AUTH_TIPS, nextTipIndex } from "@/lib/auth-tips";
import { prefersReducedMotion, subscribeToReducedMotion } from "@/lib/reduced-motion";

const ROTATE_MS = 10_000;

// Picked once per page load in the browser. The server always renders the first
// tip, and React swaps in this one right after hydration.
const firstClientTip =
  typeof window === "undefined" ? 0 : Math.floor(Math.random() * AUTH_TIPS.length);
const subscribeNever = () => () => {};
const getServerValue = () => false;

// The tip on screen, which changes on its own unless paused or motion is reduced.
function useRotatingTip(paused: boolean) {
  const firstTip = useSyncExternalStore(subscribeNever, () => firstClientTip, () => 0);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    getServerValue,
  );
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? firstTip;

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = setTimeout(() => setPicked(nextTipIndex(index, AUTH_TIPS.length)), ROTATE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, reducedMotion]);

  return { index, showNext: () => setPicked(nextTipIndex(index, AUTH_TIPS.length)) };
}

// A Discord-style loading tip: a DevStash fact or a dev joke, rotating.
export default function TipCard({ className }: { className?: string }) {
  const [paused, setPaused] = useState(false);
  // Screen readers hear tips the visitor asked for, not the automatic ones.
  const [announce, setAnnounce] = useState(false);
  const { index, showNext } = useRotatingTip(paused);

  const tip = AUTH_TIPS[index];
  const isJoke = tip.kind === "joke";
  const Icon = isJoke ? Laugh : Lightbulb;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-edge bg-card p-4 shadow-chunky [--chunk:4px] short:p-3",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1" aria-live={announce ? "polite" : "off"}>
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {isJoke ? "Dev joke" : "Did you know?"}
        </p>
        <div className="mt-0.5 grid text-sm">
          {/* Hidden copies share the cell, so the card keeps the tallest tip's height. */}
          {AUTH_TIPS.map((other) => (
            <p key={other.text} aria-hidden className="invisible [grid-area:1/1]">
              {other.text}
            </p>
          ))}
          <p key={index} className="animate-in duration-500 fade-in [grid-area:1/1]">
            {tip.text}
          </p>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Next tip"
        title="Next tip"
        onClick={() => {
          setAnnounce(true);
          showNext();
        }}
      >
        <Shuffle />
      </Button>
    </div>
  );
}
