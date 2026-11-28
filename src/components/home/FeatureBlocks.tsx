import { cn } from "cn";

import ComingSoon from "@/components/home/ComingSoon";
import { Sparkle } from "@/components/home/decorations";
import ImageSlot from "@/components/home/ImageSlot";
import Reveal from "@/components/home/Reveal";
import SectionHeading from "@/components/home/SectionHeading";
import { FEATURE_BLOCKS, type FeatureBlock } from "@/lib/home-content";

function Block({ block, flipped }: { block: FeatureBlock; flipped: boolean }) {
  return (
    <article className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
      <div className={cn("relative", flipped && "md:order-2")}>
        <div className="rounded-3xl border border-edge bg-card p-4 shadow-chunky transition-[translate,box-shadow] [--chunk:7px] hover:-translate-y-1 hover:[--chunk:11px] motion-reduce:transition-none">
          <ImageSlot name={block.image} />
        </div>
        <div
          aria-hidden
          data-speed="0.15"
          className={cn("absolute -top-6", flipped ? "-left-2" : "-right-2")}
        >
          <Sparkle className="size-12 animate-star motion-reduce:animate-none" />
        </div>
      </div>
      <div className="space-y-4">
        <h3 className="heading text-3xl uppercase [--heading-weight:700] md:text-4xl">
          {block.title}
        </h3>
        <p className="text-lg text-muted-foreground">{block.text}</p>
        {block.comingSoon && <ComingSoon>{block.comingSoon}</ComingSoon>}
      </div>
    </article>
  );
}

export default function FeatureBlocks() {
  return (
    <section
      id="features"
      className="mx-auto w-full max-w-6xl scroll-mt-20 space-y-16 px-4 py-16 md:space-y-24 md:px-6"
    >
      <SectionHeading
        title="Features"
        note="One stash for the things you reach for every day, laid out so you can see them."
      />
      {FEATURE_BLOCKS.map((block, index) => (
        <Reveal key={block.image}>
          <Block block={block} flipped={index % 2 === 1} />
        </Reveal>
      ))}
    </section>
  );
}
