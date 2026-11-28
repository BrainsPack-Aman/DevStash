import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import type { SampleCard } from "@/lib/home-content";
import { itemColorVar } from "@/lib/item-type-colors";

// A small sample item, drawn like the dashboard's item cards.
export default function FloatingCard({ card }: { card: SampleCard }) {
  const { type, title, preview } = card;

  return (
    <div
      style={{ borderLeftColor: type.color }}
      className="w-32 space-y-1 rounded-xl border border-l-[3px] border-edge bg-card p-2.5 text-left shadow-chunky [--chunk:4px] md:w-44 md:p-3"
    >
      <span
        style={itemColorVar(type.color)}
        className="text-item flex items-center gap-1.5 text-xs font-medium"
      >
        <ItemTypeIcon iconName={type.icon} className="size-3.5" />
        {type.name}
      </span>
      <p className="truncate font-heading text-sm font-medium">{title}</p>
      <code className="hidden truncate font-mono text-xs text-muted-foreground md:block">
        {preview}
      </code>
    </div>
  );
}
