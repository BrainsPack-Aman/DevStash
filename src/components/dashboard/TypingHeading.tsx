"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { nextTypingStep, type TypingState } from "@/lib/typewriter";

interface TypingHeadingProps {
  // The first one shows before typing starts and is what screen readers hear.
  messages: string[];
  paused?: boolean;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;
const getServerReducedMotion = () => false;

// The text to show right now: the first message while stopped.
function useTypewriter(messages: string[], paused: boolean) {
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const [state, setState] = useState<TypingState>(() => ({
    index: 0,
    length: messages[0].length,
    isDeleting: false,
  }));
  const stopped = paused || reducedMotion;

  useEffect(() => {
    if (stopped) return;
    const next = nextTypingStep(state, messages);
    const timer = setTimeout(() => setState(next.state), next.delay);
    return () => clearTimeout(timer);
  }, [state, messages, stopped]);

  if (stopped) return messages[0];
  return messages[state.index % messages.length].slice(0, state.length);
}

export default function TypingHeading({ messages, paused = false }: TypingHeadingProps) {
  const text = useTypewriter(messages, paused);

  return (
    <h1 className="heading grid text-3xl">
      <span className="sr-only">{messages[0]}</span>
      {/* Hidden copies share the cell, so the height fits the tallest message. */}
      {messages.map((message) => (
        <span
          key={message}
          aria-hidden
          className="invisible [grid-area:1/1] motion-reduce:hidden"
        >
          {message}
        </span>
      ))}
      <span aria-hidden className="[grid-area:1/1]">
        {text}
        {/* Takes no width, so it never wraps onto a line of its own. */}
        <span className="relative motion-reduce:hidden">
          <span className="absolute inset-y-1 left-1 w-0.5 animate-caret-blink bg-primary" />
        </span>
      </span>
    </h1>
  );
}
