"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Star, Trash2 } from "lucide-react";

import DeleteCollectionDialog from "@/components/dashboard/DeleteCollectionDialog";
import EditCollectionDialog from "@/components/dashboard/EditCollectionDialog";
import { Button } from "@/components/ui/button";

interface CollectionActionsProps {
  collection: {
    id: string;
    name: string;
    description: string;
    isFavorite: boolean;
  };
}

/** Favorite, edit and delete buttons for the collection page. Favorite does nothing yet. */
export default function CollectionActions({
  collection,
}: CollectionActionsProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button variant="ghost" size="icon-sm" aria-label="Favorite">
        <Star
          className={
            collection.isFavorite
              ? "size-4 fill-favorite text-favorite"
              : "size-4"
          }
        />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Edit"
        onClick={() => setEditOpen(true)}
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-destructive"
        aria-label="Delete"
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 className="size-4" />
      </Button>

      <EditCollectionDialog
        collection={collection}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <DeleteCollectionDialog
        collectionId={collection.id}
        name={collection.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          router.push("/collections");
          router.refresh();
        }}
      />
    </div>
  );
}
