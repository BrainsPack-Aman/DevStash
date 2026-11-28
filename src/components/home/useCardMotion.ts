import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

import { getDodgeOffset, getFlightOffset } from "@/lib/card-motion";
import type { Point } from "@/lib/eye-tracking";
import { prefersReducedMotion } from "@/lib/reduced-motion";

const DODGE_RADIUS = 180;
const DODGE_PUSH = 70;
// How long cards stay pushed aside after a finger lifts.
const TOUCH_RELEASE_MS = 400;

// The whole flight stays well under a second, leaving time to load the page.
const FLIGHT_MS = 380;
const FLIGHT_STAGGER_MS = 30;
const POP_DELAY_MS = 520;
const POP_MS = 200;
const ARRIVAL_MS = POP_DELAY_MS + POP_MS;

const AT_REST: Point = { x: 0, y: 0 };

// Each [data-card] element keeps its place; its first child is what moves.
const getCards = (scene: HTMLElement | null) =>
  scene?.querySelectorAll<HTMLElement>("[data-card]") ?? [];
const getBody = (card: HTMLElement) => card.firstElementChild as HTMLElement;

function getCenter(element: Element): Point {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

// Slides cards away from the pointer or finger, unless they are flying.
function useCardDodge(sceneRef: RefObject<HTMLElement | null>, flightRef: RefObject<number | null>) {
  useEffect(() => {
    let frame = 0;
    let releaseTimer = 0;
    let pointer: Point | null = null;

    const update = () => {
      frame = 0;
      if (flightRef.current !== null) return;
      for (const card of getCards(sceneRef.current)) {
        const { x, y } = pointer
          ? getDodgeOffset(getCenter(card), pointer, DODGE_RADIUS, DODGE_PUSH)
          : AT_REST;
        getBody(card).style.transform = `translate(${x}px, ${y}px)`;
      }
    };
    const lookAt = (next: Point | null) => {
      pointer = next;
      frame ||= requestAnimationFrame(update);
    };
    const follow = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      clearTimeout(releaseTimer);
      if (!prefersReducedMotion()) lookAt({ x: clientX, y: clientY });
    };
    const followTouch = (event: TouchEvent) => follow(event.touches[0]);
    const release = () => lookAt(null);
    const releaseSoon = () => {
      releaseTimer = window.setTimeout(release, TOUCH_RELEASE_MS);
    };

    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    window.addEventListener("pointermove", follow, options);
    window.addEventListener("pointerdown", follow, options);
    window.addEventListener("touchmove", followTouch, options);
    window.addEventListener("touchend", releaseSoon, options);
    window.addEventListener("touchcancel", releaseSoon, options);
    document.documentElement.addEventListener("mouseleave", release, options);
    return () => {
      listeners.abort();
      clearTimeout(releaseTimer);
      cancelAnimationFrame(frame);
    };
  }, [sceneRef, flightRef]);
}

export function useCardMotion() {
  const sceneRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // The arrival timer, set from take-off until the page is left.
  const flightRef = useRef<number | null>(null);

  useCardDodge(sceneRef, flightRef);

  // Next keeps a page you leave, hidden, so put the cards back for the return.
  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const box = boxRef.current;
    return () => {
      clearTimeout(flightRef.current ?? undefined);
      flightRef.current = null;
      box?.getAnimations().forEach((animation) => animation.cancel());
      for (const card of getCards(scene)) getBody(card).removeAttribute("style");
    };
  }, []);

  // Sends the cards into the box one after another, then calls onArrive.
  function flyToBox(onArrive: () => void) {
    const box = boxRef.current;
    if (!box || flightRef.current !== null) return;

    const target = getCenter(box);
    getCards(sceneRef.current).forEach((card, index) => {
      const { x, y } = getFlightOffset(getCenter(card), target);
      Object.assign(getBody(card).style, {
        transitionDuration: `${FLIGHT_MS}ms`,
        transitionDelay: `${index * FLIGHT_STAGGER_MS}ms`,
        transform: `translate(${x}px, ${y}px) scale(0.1)`,
        opacity: "0",
      });
    });
    box.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], {
      delay: POP_DELAY_MS,
      duration: POP_MS,
      easing: "ease-out",
    });
    flightRef.current = window.setTimeout(onArrive, ARRIVAL_MS);
  }

  return { sceneRef, boxRef, flyToBox };
}
