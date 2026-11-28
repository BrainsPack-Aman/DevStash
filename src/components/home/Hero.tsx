"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";

import TypingHeading from "@/components/dashboard/TypingHeading";
import { Orbits, Sparkle } from "@/components/home/decorations";
import { useCardMotion } from "@/components/home/useCardMotion";
import { buttonVariants } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/reduced-motion";

interface HeroProps {
  headlines: string[];
  image: ReactNode;
  cards: ReactNode[];
}

// Where each card floats around the image.
const CARD_SLOTS = [
  "top-0 left-0",
  "top-[9%] right-0",
  "bottom-[7%] left-[1%]",
  "bottom-0 right-[5%]",
];

const BUTTON = "h-12 px-6 text-base";

function HeroText({ headlines, onOpen }: { headlines: string[]; onOpen: () => boolean }) {
  return (
    <div className="relative z-10 text-center lg:text-left">
      <TypingHeading
        messages={headlines}
        className="text-4xl uppercase [--heading-weight:700] sm:text-5xl xl:text-6xl"
      />
      <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground lg:mx-0">
        One home for your snippets, prompts, commands, notes and links, so you stop digging through
        chats, bookmarks and old projects.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
        {/* onNavigate skips new-tab clicks, which follow the link as usual. */}
        <Link
          href="/dashboard"
          onNavigate={(event) => {
            if (onOpen()) event.preventDefault();
          }}
          className={cn(buttonVariants(), BUTTON)}
        >
          Open my stash
        </Link>
        <a href="#how" className={cn(buttonVariants({ variant: "outline" }), BUTTON)}>
          See how it works
        </a>
      </div>
      <p className="mt-5 text-sm text-muted-foreground">
        Early preview: adding your own items is coming soon.
      </p>
    </div>
  );
}

// The first screen: the typed headline beside the image and its floating cards,
// which fly into the image on the way to the dashboard.
export default function Hero({ headlines, image, cards }: HeroProps) {
  const router = useRouter();
  const { sceneRef, boxRef, flyToBox } = useCardMotion();

  // Returns whether it took over the navigation.
  const flyToDashboard = () => {
    if (prefersReducedMotion()) return false;
    flyToBox(() => router.push("/dashboard"));
    return true;
  };

  return (
    <section
      ref={sceneRef}
      className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-10 md:px-6 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-2 lg:py-6"
    >
      <HeroText headlines={headlines} onOpen={flyToDashboard} />

      <div className="relative mx-auto w-full max-w-xl py-14">
        <Orbits />
        <div data-speed="-0.08">
          <div ref={boxRef}>
            <div className="animate-bob px-6 motion-reduce:animate-none">{image}</div>
          </div>
        </div>
        {cards.map((card, index) => (
          <div key={index} data-card aria-hidden className={cn("absolute", CARD_SLOTS[index])}>
            <div className="transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none">
              <div
                className="animate-drift motion-reduce:animate-none"
                style={{ animationDelay: `${index * -1.6}s` }}
              >
                {card}
              </div>
            </div>
          </div>
        ))}
        <div aria-hidden data-speed="0.18" className="absolute top-0 left-1/2">
          <Sparkle className="size-10 animate-star text-highlight motion-reduce:animate-none" />
        </div>
        <div aria-hidden data-speed="0.3" className="absolute top-[46%] -left-1">
          <Sparkle className="size-6 animate-twinkle motion-reduce:animate-none" />
        </div>
        <div aria-hidden data-speed="-0.2" className="absolute right-2 bottom-[34%]">
          <Sparkle className="size-8 animate-twinkle [animation-delay:-1.5s] motion-reduce:animate-none" />
        </div>
      </div>
    </section>
  );
}
