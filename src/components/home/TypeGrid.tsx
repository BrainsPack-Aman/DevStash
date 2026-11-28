import { cn } from "cn";

import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import ComingSoon from "@/components/home/ComingSoon";
import Reveal from "@/components/home/Reveal";
import SectionHeading from "@/components/home/SectionHeading";
import { ITEM_TYPES, TYPE_DETAILS, TYPE_SECTION_TEXT } from "@/lib/home-content";
import { itemColorVar } from "@/lib/item-type-colors";

// The cards take turns being light, accent colored and dark.
const CARD_STYLES = [
  { card: "bg-card", label: "bg-highlight text-highlight-foreground" },
  { card: "bg-highlight text-highlight-foreground", label: "bg-background text-foreground" },
  { card: "bg-foreground text-background", label: "bg-background text-foreground" },
];

function TypeCard({ type, index }: { type: (typeof ITEM_TYPES)[number]; index: number }) {
  const style = CARD_STYLES[index % CARD_STYLES.length];
  const detail = TYPE_DETAILS[type.slug];

  return (
    <div
      className={cn(
        "group flex h-full items-start justify-between gap-4 rounded-3xl border border-edge p-6 shadow-chunky transition-[translate,box-shadow] [--chunk:6px] hover:-translate-y-1 hover:[--chunk:10px] motion-reduce:transition-none",
        style.card,
      )}
    >
      <div className="space-y-3">
        <h3 className={cn("heading w-fit rounded-md px-2 text-2xl", style.label)}>{type.name}s</h3>
        <p>{detail?.description}</p>
        {detail?.comingSoon && (
          // Inverted tags need a light surface behind them on the dark cards.
          <div className="w-fit rounded-lg bg-background p-1 text-foreground">
            <ComingSoon />
          </div>
        )}
      </div>
      <span className="flex size-20 shrink-0 items-center justify-center rounded-full border border-edge bg-background transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12 motion-reduce:transition-none">
        <span style={itemColorVar(type.color)} className="text-item">
          <ItemTypeIcon iconName={type.icon} className="size-9" />
        </span>
      </span>
    </div>
  );
}

export default function TypeGrid() {
  return (
    <section id="types" className="mx-auto w-full max-w-6xl scroll-mt-20 space-y-10 px-4 py-16 md:px-6">
      <SectionHeading title="Item types" note={TYPE_SECTION_TEXT} />
      <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {ITEM_TYPES.map((type, index) => (
          // An odd card at the end takes the whole row.
          <li key={type.slug} className="md:last:odd:col-span-2">
            <Reveal>
              <TypeCard type={type} index={index} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
