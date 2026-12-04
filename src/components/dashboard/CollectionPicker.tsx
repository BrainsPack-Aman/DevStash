"use client";

import { Check, Folder } from "lucide-react";

import { useCollectionOptions } from "@/components/dashboard/CollectionOptions";

interface CollectionPickerProps {
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  /** Names the group for screen readers; the visible label sits beside it in the form. */
  labelledBy?: string;
}

/** Toggle chips for the user's collections: any number can be on, including none. */
export default function CollectionPicker({ value, onChange, disabled = false, labelledBy }: CollectionPickerProps) {
  const options = useCollectionOptions();

  if (options.length === 0) {
    return <p className="text-sm text-muted-foreground">You have no collections yet. Create one from the top bar.</p>;
  }

  const selected = new Set(value);
  function toggle(id: string) {
    onChange(selected.has(id) ? value.filter((existing) => existing !== id) : [...value, id]);
  }

  return (
    <div role="group" aria-labelledby={labelledBy} className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
      {options.map((option) => {
        const on = selected.has(option.id);
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => toggle(option.id)}
            className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 ${
              on
                ? "border-primary bg-primary/15 text-foreground"
                : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {on ? <Check className="size-3.5 shrink-0" aria-hidden /> : <Folder className="size-3.5 shrink-0" aria-hidden />}
            <span className="truncate">{option.name}</span>
          </button>
        );
      })}
    </div>
  );
}
