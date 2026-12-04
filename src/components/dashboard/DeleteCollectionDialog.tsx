"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { deleteCollection } from "@/actions/collections";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";

interface DeleteCollectionDialogProps {
  collectionId: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

export default function DeleteCollectionDialog({
  collectionId,
  name,
  open,
  onOpenChange,
  onDeleted,
}: DeleteCollectionDialogProps) {
  const [pending, startTransition] = useTransition();

  function confirmDelete() {
    startTransition(async () => {
      const result = await safeAction(() => deleteCollection(collectionId));
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      onOpenChange(false);
      toast.success("Collection deleted.", { toasterId: ITEM_TOASTER_ID });
      onDeleted();
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // Keep the dialog up while the request is running.
        if (pending) return;
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this collection?</AlertDialogTitle>
          <AlertDialogDescription>
            &ldquo;{name}&rdquo; will be deleted. Its items are not deleted; they just will not be in this
            collection anymore.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" disabled={pending} />}>Cancel</AlertDialogClose>
          <Button variant="destructive" onClick={confirmDelete} disabled={pending}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
