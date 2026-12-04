"use client";

import { createContext, useContext, useMemo } from "react";

import { useCreatedCollections } from "@/components/dashboard/CreatedCollections";
import { mergeCreatedCollections } from "@/lib/merge-collections";

export interface CollectionOption {
  id: string;
  name: string;
}

const CollectionOptionsContext = createContext<CollectionOption[]>([]);

/**
 * The signed-in user's collections, loaded by the server shell, for the forms that put an item in
 * collections. Reading them here avoids fetching them again in the browser. A collection created
 * in this session is added at once; the refresh that follows then brings it into the server list.
 */
export function CollectionOptionsProvider({
  collections,
  children,
}: {
  collections: CollectionOption[];
  children: React.ReactNode;
}) {
  const created = useCreatedCollections();
  const merged = useMemo(
    () =>
      mergeCreatedCollections(
        collections,
        created.map(({ id, name }) => ({ id, name })),
      ),
    [collections, created],
  );

  return <CollectionOptionsContext.Provider value={merged}>{children}</CollectionOptionsContext.Provider>;
}

export function useCollectionOptions(): CollectionOption[] {
  return useContext(CollectionOptionsContext);
}
