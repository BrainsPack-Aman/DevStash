"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";

import AddItemsDialog from "@/components/dashboard/AddItemsDialog";
import DeleteCollectionDialog from "@/components/dashboard/DeleteCollectionDialog";
import EditCollectionDialog from "@/components/dashboard/EditCollectionDialog";
import { setCollectionFavorite } from "@/actions/collections";
import { useFavoriteToggle } from "@/components/dashboard/useFavoriteToggle";
import { Button } from "@/components/ui/button";

interface CollectionActionsProps {
  collection: {
    id: string;
    name: string;
    description: string;
    isFavorite: boolean;
  };
}

/** Add items, favorite, edit and delete buttons for the collection page. */
export default function CollectionActions({
  collection,
}: CollectionActionsProps) {
  const router = useRouter();
  const favorite = useFavoriteToggle({
    isFavorite: collection.isFavorite,
    save: (wanted) => setCollectionFavorite(collection.id, wanted),
  });
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
        <Plus className="size-4" />
        Add items
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Favorite"
        aria-pressed={favorite.isFavorite}
        onClick={favorite.toggle}
      >
        <Star
          className={
            favorite.isFavorite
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

      <AddItemsDialog collectionId={collection.id} open={addOpen} onOpenChange={setAddOpen} />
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
