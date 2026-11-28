import { Minus, Plus } from "lucide-react";

import ComingSoon from "@/components/home/ComingSoon";
import Reveal from "@/components/home/Reveal";
import SectionHeading from "@/components/home/SectionHeading";
import { STEPS, type Step } from "@/lib/home-content";

// A <details> element, so it opens without JavaScript. Sharing a name keeps one
// step open at a time.
function StepItem({ step, number }: { step: Step; number: number }) {
  return (
    <details
      name="how-it-works"
      open={number === 1}
      className="group rounded-3xl border border-edge bg-card shadow-chunky transition-colors open:bg-highlight open:text-highlight-foreground motion-reduce:transition-none"
    >
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-3xl p-5 md:gap-6 md:p-6 [&::-webkit-details-marker]:hidden">
        <span className="heading text-3xl md:text-5xl">{String(number).padStart(2, "0")}</span>
        <h3 className="heading flex-1 text-xl md:text-2xl">{step.title}</h3>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-edge bg-background text-foreground">
          <Plus aria-hidden className="size-5 group-open:hidden" />
          <Minus aria-hidden className="hidden size-5 group-open:block" />
        </span>
      </summary>
      <div className="space-y-3 border-t border-current/30 p-5 md:px-6">
        <p className="text-lg">{step.text}</p>
        {step.comingSoon && <ComingSoon>{step.comingSoon}</ComingSoon>}
      </div>
    </details>
  );
}

export default function Steps() {
  return (
    <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-20 space-y-10 px-4 py-16 md:px-6">
      <SectionHeading title="How it works" note="Four steps from scattered to stashed." />
      <Reveal>
        <div className="space-y-5">
          {STEPS.map((step, index) => (
            <StepItem key={step.title} step={step} number={index + 1} />
          ))}
        </div>
      </Reveal>
    </section>
  );
}
