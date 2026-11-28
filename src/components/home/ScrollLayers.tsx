"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { getParallaxOffset } from "@/lib/parallax";
import { prefersReducedMotion } from "@/lib/reduced-motion";

const LIMIT = 80;

function placeLayer(layer: HTMLElement) {
  const { top, height } = layer.getBoundingClientRect();
  // Measure from the resting place, not from where the last offset put it.
  const center = top - Number(layer.dataset.offset ?? 0) + height / 2;
  const offset = getParallaxOffset(center, window.innerHeight, Number(layer.dataset.speed), LIMIT);
  layer.dataset.offset = String(offset);
  layer.style.translate = `0 ${offset}px`;
}

// Moves every [data-speed] element inside it at its own pace while scrolling.
export default function ScrollLayers({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (prefersReducedMotion()) return;
      ref.current?.querySelectorAll<HTMLElement>("[data-speed]").forEach(placeLayer);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="flex flex-1 flex-col overflow-x-clip">
      {children}
    </div>
  );
}
