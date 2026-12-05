"use client";

import { useMemo, useState } from "react";

import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { Input } from "@/components/ui/input";
import { itemColorVar } from "@/lib/item-type-colors";
import type { ItemOption } from "@/types/dashboard";

interface ItemPickerProps {
  /** Null while the list is loading. */
  options: ItemOption[] | null;
  selected: ReadonlySet<string>;
  onChange: (selected: Set<string>) => void;
  emptyText: string;
  disabled?: boolean;
}

/** A searchable checklist of items. */
export default function ItemPicker({ options, selected, onChange, emptyText, disabled }: ItemPickerProps) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (options ?? []).filter((option) => option.title.toLowerCase().includes(needle));
  }, [options, query]);

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  }

  if (options === null) return <p className="py-6 text-center text-sm text-muted-foreground">Loading items…</p>;
  if (options.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <div className="space-y-2">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search items"
        aria-label="Search items"
      />
      <ul className="max-h-60 divide-y overflow-y-auto rounded-md border">
        {visible.map((option) => (
          <li key={option.id} className="min-w-0">
            <label className="flex min-w-0 cursor-pointer items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60">
              <input
                type="checkbox"
                checked={selected.has(option.id)}
                onChange={() => toggle(option.id)}
                disabled={disabled}
                className="size-4 accent-primary"
              />
              <span className="text-item shrink-0" style={itemColorVar(option.type.color)} title={option.type.name}>
                <ItemTypeIcon iconName={option.type.icon} className="size-3.5" />
              </span>
              <span className="truncate">{option.title}</span>
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">No items match.</li>}
      </ul>
      <p className="text-xs text-muted-foreground">{selected.size} selected</p>
    </div>
  );
}
