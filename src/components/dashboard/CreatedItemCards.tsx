"use client";

import { useContext } from "react";

import { CreatedItemsContext } from "@/components/dashboard/CreatedItems";
import ItemCard from "@/components/dashboard/ItemCard";

/**
 * Cards for the items just created, placed first in a grid. `existingIds` are the ids the server
 * already rendered (skipped, so nothing shows twice); `typeName` limits them to one item type.
 */
export function CreatedItemCards({ existingIds, typeName }: { existingIds: string[]; typeName?: string }) {
  const context = useContext(CreatedItemsContext);
  const known = new Set(existingIds);

  return (
    <>
      {context?.items
        .filter((item) => !known.has(item.id) && (!typeName || item.type.name === typeName))
        .map((item) => (
          <ItemCard key={item.id} item={item} animate />
        ))}
    </>
  );
}
