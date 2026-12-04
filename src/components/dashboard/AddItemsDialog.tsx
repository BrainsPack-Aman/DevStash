"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { addItemsToCollection, getItemOptions } from "@/actions/collections";
import ItemPicker from "@/components/dashboard/ItemPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { ItemOption } from "@/types/dashboard";

interface AddItemsDialogProps {
  collectionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Picks some of the user's items that are not in the collection yet and adds them. */
export default function AddItemsDialog({ collectionId, open, onOpenChange }: AddItemsDialogProps) {
  const router = useRouter();
  const [options, setOptions] = useState<ItemOption[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  // The parent opens the dialog, so load whenever it becomes open: a fresh list, no leftover choices.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void safeAction(() => getItemOptions(collectionId)).then((result) => {
      if (cancelled) return;
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        onOpenChange(false);
        return;
      }
      setOptions(result.data);
    });
    return () => {
      // Closing clears the list and the choices, so the next opening starts fresh.
      cancelled = true;
      setOptions(null);
      setSelected(new Set());
    };
  }, [open, collectionId, onOpenChange]);

  function submit() {
    startTransition(async () => {
      const result = await safeAction(() => addItemsToCollection(collectionId, [...selected]));
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      toast.success(result.added === 1 ? "1 item added." : `${result.added} items added.`, {
        toasterId: ITEM_TOASTER_ID,
      });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add items</DialogTitle>
          <DialogDescription>Choose items to put in this collection.</DialogDescription>
        </DialogHeader>

        <ItemPicker
          options={options}
          selected={selected}
          onChange={setSelected}
          disabled={pending}
          emptyText="All of your items are already in this collection."
        />

        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
          <Button type="button" onClick={submit} disabled={pending || selected.size === 0}>
            {pending ? "Adding…" : "Add items"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
