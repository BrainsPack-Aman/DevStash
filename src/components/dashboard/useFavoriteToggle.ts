"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";

interface FavoriteToggleOptions {
  /** The saved value; the star follows it once the server answers. */
  isFavorite: boolean;
  /** Saves the wanted value (an item or collection action). */
  save: (favorite: boolean) => Promise<{ success: true; data: { isFavorite: boolean } } | { success: false; error: string }>;
  /** Called with the saved value, before the page refreshes. */
  onSaved?: (isFavorite: boolean) => void;
}

/**
 * Flips a favorite star at once and saves it. If saving fails the star goes back and an error
 * toast shows; if it works a toast confirms and the page refreshes so the Favorites page, the
 * sidebar and the stats follow.
 */
export function useFavoriteToggle({ isFavorite, save, onSaved }: FavoriteToggleOptions) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useOptimistic(isFavorite);
  const [pending, startTransition] = useTransition();

  function toggle() {
    if (pending) return;
    const wanted = !optimistic;
    startTransition(async () => {
      setOptimistic(wanted);
      const result = await safeAction(() => save(wanted));
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      toast.success(wanted ? "Added to favorites." : "Removed from favorites.", { toasterId: ITEM_TOASTER_ID });
      onSaved?.(result.data.isFavorite);
      router.refresh();
    });
  }

  return { isFavorite: optimistic, pending, toggle };
}
