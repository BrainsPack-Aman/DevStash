import Link from "next/link";
import { cn } from "cn";

import { Sparkle } from "@/components/home/decorations";
import ImageSlot from "@/components/home/ImageSlot";
import Reveal from "@/components/home/Reveal";
import { buttonVariants } from "@/components/ui/button";

export default function ClosingBanner() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6">
      <Reveal>
        <div className="relative space-y-8 rounded-[2.5rem] border border-edge bg-card px-5 py-12 text-center shadow-chunky [--chunk:8px] md:px-10">
          <div aria-hidden data-speed="0.2" className="absolute top-6 left-5 md:left-10">
            <Sparkle className="animate-twinkle motion-reduce:animate-none" />
          </div>
          <div aria-hidden data-speed="-0.15" className="absolute -top-6 right-6">
            <Sparkle className="size-14 animate-star text-highlight motion-reduce:animate-none" />
          </div>
          <h2 className="heading mx-auto max-w-3xl text-4xl text-balance uppercase [--heading-weight:700] md:text-6xl">
            Stop hunting. Start stashing.
          </h2>
          <Link
            href="/dashboard"
            className={cn(buttonVariants(), "h-12 px-6 text-base")}
          >
            Open my stash
          </Link>
          <div className="mx-auto max-w-4xl">
            <ImageSlot name="closing" />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
