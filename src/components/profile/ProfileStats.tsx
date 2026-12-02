import { Folder, LayoutGrid } from "lucide-react";

import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { DASHBOARD_CARD_CLASS } from "@/lib/card-styles";
import { itemColorVar, itemTintStyle } from "@/lib/item-type-colors";
import type { ProfileData } from "@/types/profile";

export default function ProfileStats({ profile }: { profile: ProfileData }) {
  const { totalItems, totalCollections, typeCounts } = profile;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className={`${DASHBOARD_CARD_CLASS} flex items-center gap-3`}>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-stat-blue-surface text-stat-blue">
            <LayoutGrid className="size-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total items</p>
            <p className="text-2xl font-semibold leading-tight">{totalItems}</p>
          </div>
        </div>
        <div className={`${DASHBOARD_CARD_CLASS} flex items-center gap-3`} style={{ animationDelay: "60ms" }}>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-stat-violet-surface text-stat-violet">
            <Folder className="size-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total collections</p>
            <p className="text-2xl font-semibold leading-tight">{totalCollections}</p>
          </div>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {typeCounts.map((type, index) => (
          <li
            key={type.id}
            style={{ animationDelay: `${(index + 2) * 60}ms` }}
            className={`${DASHBOARD_CARD_CLASS} flex items-center gap-3`}
          >
            <span
              style={itemTintStyle(type.color)}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg"
            >
              <ItemTypeIcon iconName={type.icon} style={itemColorVar(type.color)} className="text-item size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">{type.name}s</p>
              <p className="text-lg font-semibold leading-tight">{type.count}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
