"use client";

import { useContext } from "react";

import { CreatedItemsContext } from "@/components/dashboard/CreatedItems";
import FileRow from "@/components/dashboard/FileRow";
import ItemCard from "@/components/dashboard/ItemCard";

/**
 * Cards for the items just created, placed first in a grid. `existingIds` are the ids the server
 * already rendered (skipped, so nothing shows twice); `typeName` limits them to one item type;
 * `variant` picks cards (default), list rows (the Files list).
 */
export function CreatedItemCards({
  existingIds,
  typeName,
  variant = "card",
}: {
  existingIds: string[];
  typeName?: string;
  variant?: "card" | "row";
}) {
  const context = useContext(CreatedItemsContext);
  const known = new Set(existingIds);

  return (
    <>
      {context?.items
        .filter((item) => !known.has(item.id) && (!typeName || item.type.name === typeName))
        .map((item) => (
          variant === "row" ? (
            <FileRow key={item.id} item={item} />
          ) : (
            <ItemCard key={item.id} item={item} animate />
          )
        ))}
    </>
  );
}
