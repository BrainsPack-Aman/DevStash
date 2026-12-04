"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { getItemOptions } from "@/actions/collections";
import { useAddCreatedCollection } from "@/components/dashboard/CreatedCollections";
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
import { Input } from "@/components/ui/input";
import { COLLECTION_LIMITS } from "@/lib/collection-schemas";
import { FAILED_MESSAGE, safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { FieldErrors } from "@/types/auth";
import type { CreateCollectionResponse, ItemOption } from "@/types/dashboard";

const textareaClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

const labelClass = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

interface NewCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

async function postCollection(name: string, description: string, itemIds: string[]): Promise<CreateCollectionResponse> {
  try {
    const response = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, itemIds }),
    });
    return (await response.json()) as CreateCollectionResponse;
  } catch {
    return { success: false, error: FAILED_MESSAGE };
  }
}

export default function NewCollectionDialog({ open, onOpenChange }: NewCollectionDialogProps) {
  const router = useRouter();
  const addCreatedCollection = useAddCreatedCollection();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [itemOptions, setItemOptions] = useState<ItemOption[] | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  function reset() {
    setName("");
    setDescription("");
    setSelectedItems(new Set());
    setErrors({});
  }

  // The top bar opens the dialog, so load the user's items whenever it becomes open.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void safeAction(() => getItemOptions()).then((result) => {
      // A failed load only means no picker: the collection can still be created empty.
      if (!cancelled) setItemOptions(result.success ? result.data : []);
    });
    return () => {
      cancelled = true;
      setItemOptions(null);
    };
  }, [open]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await postCollection(name, description, [...selectedItems]);
      if (!result.success) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      toast.success("Collection created.", { toasterId: ITEM_TOASTER_ID });
      onOpenChange(false);
      reset();
      // Show it now; the refresh then brings the server-rendered sidebar, cards and stats up to date.
      addCreatedCollection(result.data);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New collection</DialogTitle>
          <DialogDescription>Group related items together.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-collection-name" className={labelClass}>
              Name
            </label>
            <Input
              id="new-collection-name"
              value={name}
              maxLength={COLLECTION_LIMITS.name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-collection-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="new-collection-description"
              rows={3}
              className={textareaClass}
              value={description}
              maxLength={COLLECTION_LIMITS.description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>

          <div className="space-y-1.5">
            <span className={labelClass}>Items (optional)</span>
            <ItemPicker
              options={itemOptions}
              selected={selectedItems}
              onChange={setSelectedItems}
              disabled={pending}
              emptyText="You have no items yet."
            />
          </div>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending ? "Creating…" : "Create collection"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
