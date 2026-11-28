import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { Sparkle } from "@/components/home/decorations";
import { ITEM_TYPES } from "@/lib/home-content";

// One half of the ribbon, long enough to fill a wide screen.
function RibbonHalf() {
  return (
    <ul className="flex shrink-0 items-center">
      {[...ITEM_TYPES, ...ITEM_TYPES].map((type, index) => (
        <li key={index} className="heading flex items-center gap-3 pr-10 text-xl uppercase">
          <ItemTypeIcon iconName={type.icon} className="size-6" />
          {type.name}s
          <Sparkle className="ml-7 size-5" />
        </li>
      ))}
    </ul>
  );
}

// A band of item types that scrolls sideways and pauses under the pointer. It is
// decoration: the same types are listed further down.
export default function Marquee() {
  return (
    <div aria-hidden className="overflow-hidden py-8">
      <div className="-mx-4 -rotate-2 border-y border-edge bg-highlight py-4 text-highlight-foreground">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none">
          <RibbonHalf />
          <RibbonHalf />
        </div>
      </div>
    </div>
  );
}
