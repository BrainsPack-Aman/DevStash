"use client";

import { useEffect, useRef } from "react";

import { getPupilOffset, type Point } from "@/lib/eye-tracking";

// How much of the room between its middle and the rim a pupil may use.
const PUPIL_REACH = 0.85;

// The right eye sits a little lower than the left one.
const EYE_POSITIONS = ["", "translate-y-[10%]"];

function lookAt(eye: HTMLElement, target: Point) {
  const pupil = eye.firstElementChild as HTMLElement;
  const { left, top, width, height } = eye.getBoundingClientRect();
  const center = { x: left + width / 2, y: top + height / 2 };
  const reach = ((width - pupil.offsetWidth) / 2) * PUPIL_REACH;
  const { x, y } = getPupilOffset(center, target, reach);
  pupil.style.transform = `translate(${x}px, ${y}px)`;
}

// Turns each pupil toward the pointer, at most once per frame and without
// re-rendering.
function usePointerGaze() {
  const eyesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let target: Point = { x: 0, y: 0 };

    const update = () => {
      frame = 0;
      for (const eye of eyesRef.current?.children ?? []) lookAt(eye as HTMLElement, target);
    };
    const follow = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      target = { x: clientX, y: clientY };
      frame ||= requestAnimationFrame(update);
    };
    // Pointer events stop once a finger starts scrolling; touch events go on.
    const followTouch = (event: TouchEvent) => follow(event.touches[0]);

    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerdown", follow);
    window.addEventListener("touchmove", followTouch, { passive: true });
    return () => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerdown", follow);
      window.removeEventListener("touchmove", followTouch);
      cancelAnimationFrame(frame);
    };
  }, []);

  return eyesRef;
}

export default function CursorEyes() {
  const eyesRef = usePointerGaze();

  return (
    <div
      ref={eyesRef}
      aria-hidden
      className="flex justify-center gap-[min(4vw,2.5rem)] pb-[min(4vw,4vh,2.4rem)]"
    >
      {EYE_POSITIONS.map((position) => (
        <div
          key={position}
          className={`flex size-[min(40vw,40vh,24rem)] items-center justify-center rounded-full bg-white ${position}`}
        >
          <div className="size-[43%] rounded-full bg-(--eye-pupil) transition-transform duration-100 ease-out motion-reduce:transition-none" />
        </div>
      ))}
    </div>
  );
}
