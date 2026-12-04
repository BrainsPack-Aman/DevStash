"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";

import { removeItemFromCollection } from "@/actions/collections";
import ItemCard from "@/components/dashboard/ItemCard";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { DashboardItem } from "@/types/dashboard";

interface CollectionItemCardProps {
  collectionId: string;
  item: DashboardItem;
  index: number;
}

/** An item card on a collection page, with a button that takes the item out of the collection. */
export default function CollectionItemCard({ collectionId, item, index }: CollectionItemCardProps) {
  const router = useRouter();
  const [removed, setRemoved] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await safeAction(() => removeItemFromCollection(collectionId, item.id));
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      // Gone at once; the refresh brings the count and the rest of the page up to date.
      setRemoved(true);
      toast.success("Removed from this collection.", { toasterId: ITEM_TOASTER_ID });
      router.refresh();
    });
  }

  if (removed) return null;

  return (
    <div className="group/remove relative">
      <ItemCard item={item} index={index} />
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        aria-label={`Remove ${item.title} from this collection`}
        title="Remove from this collection"
        className="absolute -top-2 -right-2 z-10 flex size-6 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm transition-opacity hover:bg-destructive hover:text-white focus-visible:opacity-100 disabled:opacity-60 md:opacity-0 md:group-hover/remove:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
