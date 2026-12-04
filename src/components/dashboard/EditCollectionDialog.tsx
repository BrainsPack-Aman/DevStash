"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { updateCollection } from "@/actions/collections";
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
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { FieldErrors } from "@/types/auth";

const textareaClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

const labelClass = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

interface EditCollectionDialogProps {
  collection: { id: string; name: string; description: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function EditCollectionDialog({ collection, open, onOpenChange }: EditCollectionDialogProps) {
  const router = useRouter();
  const [name, setName] = useState(collection.name);
  const [description, setDescription] = useState(collection.description);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await safeAction(() => updateCollection(collection.id, { name, description }));
      if (!result.success) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      toast.success("Collection updated.", { toasterId: ITEM_TOASTER_ID });
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) {
          // Start from what is saved, not from an abandoned edit.
          setName(collection.name);
          setDescription(collection.description);
          setErrors({});
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit collection</DialogTitle>
          <DialogDescription>Change the name and description.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={`edit-collection-name-${collection.id}`} className={labelClass}>
              Name
            </label>
            <Input
              id={`edit-collection-name-${collection.id}`}
              value={name}
              maxLength={COLLECTION_LIMITS.name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`edit-collection-description-${collection.id}`} className={labelClass}>
              Description
            </label>
            <textarea
              id={`edit-collection-description-${collection.id}`}
              rows={3}
              className={textareaClass}
              value={description}
              maxLength={COLLECTION_LIMITS.description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
