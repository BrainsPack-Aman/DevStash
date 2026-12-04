"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";

import { setCollectionFavorite } from "@/actions/collections";
import DeleteCollectionDialog from "@/components/dashboard/DeleteCollectionDialog";
import EditCollectionDialog from "@/components/dashboard/EditCollectionDialog";
import { useFavoriteToggle } from "@/components/dashboard/useFavoriteToggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface CollectionCardMenuProps {
  collection: {
    id: string;
    name: string;
    description: string;
    isFavorite: boolean;
  };
}

/** The 3-dots menu of a collection card: favorite, edit and delete. */
export default function CollectionCardMenu({
  collection,
}: CollectionCardMenuProps) {
  const router = useRouter();
  const favorite = useFavoriteToggle({
    isFavorite: collection.isFavorite,
    save: (wanted) => setCollectionFavorite(collection.id, wanted),
  });
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="-mt-1 -mr-1 text-muted-foreground"
              aria-label={`Actions for ${collection.name}`}
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={favorite.toggle}>
            <Star className={favorite.isFavorite ? "fill-favorite text-favorite" : undefined} />
            {favorite.isFavorite ? "Unfavorite" : "Favorite"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
        onDeleted={() => router.refresh()}
      />
    </>
  );
}
