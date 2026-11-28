import type { Metadata } from "next";

import ClosingBanner from "@/components/home/ClosingBanner";
import FeatureBlocks from "@/components/home/FeatureBlocks";
import FloatingCard from "@/components/home/FloatingCard";
import Hero from "@/components/home/Hero";
import HomeFooter from "@/components/home/HomeFooter";
import HomeHeader from "@/components/home/HomeHeader";
import ImageSlot from "@/components/home/ImageSlot";
import Marquee from "@/components/home/Marquee";
import ScrollLayers from "@/components/home/ScrollLayers";
import Steps from "@/components/home/Steps";
import TypeGrid from "@/components/home/TypeGrid";
import { HEADLINES, SAMPLE_CARDS } from "@/lib/home-content";

export const metadata: Metadata = {
  title: "DevStash | Your developer knowledge hub",
};

export default function Home() {
  // The cards and image are rendered here, so their data stays out of the client code.
  const cards = SAMPLE_CARDS.map((card) => <FloatingCard key={card.title} card={card} />);

  return (
    <ScrollLayers>
      <HomeHeader />
      <main>
        <Hero headlines={HEADLINES} cards={cards} image={<ImageSlot name="hero" preload />} />
        <Marquee />
        <FeatureBlocks />
        <TypeGrid />
        <Steps />
        <ClosingBanner />
      </main>
      <HomeFooter />
    </ScrollLayers>
  );
}
