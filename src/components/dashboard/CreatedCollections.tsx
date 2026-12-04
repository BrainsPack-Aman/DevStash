"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

import CollectionCard from "@/components/dashboard/CollectionCard";
import type { DashboardCollection } from "@/types/dashboard";

interface CreatedCollectionsValue {
  collections: DashboardCollection[];
  add: (collection: DashboardCollection) => void;
}

const CreatedCollectionsContext = createContext<CreatedCollectionsValue | null>(null);

/**
 * Collections created in this session. The sidebar, the dashboard and the collection pickers are
 * server-rendered, so a new collection would only show once the refresh that follows a create has
 * finished (several seconds on a slow database). These entries fill the gap and step aside when
 * the server list has the collection.
 */
export function CreatedCollectionsProvider({ children }: { children: React.ReactNode }) {
  const [collections, setCollections] = useState<DashboardCollection[]>([]);
  const add = useCallback(
    (collection: DashboardCollection) => setCollections((previous) => [collection, ...previous]),
    [],
  );
  const value = useMemo(() => ({ collections, add }), [collections, add]);

  return <CreatedCollectionsContext.Provider value={value}>{children}</CreatedCollectionsContext.Provider>;
}

export function useAddCreatedCollection(): (collection: DashboardCollection) => void {
  const context = useContext(CreatedCollectionsContext);
  if (!context) throw new Error("useAddCreatedCollection must be used inside CreatedCollectionsProvider");
  return context.add;
}

/** The collections created in this session, newest first. */
export function useCreatedCollections(): DashboardCollection[] {
  return useContext(CreatedCollectionsContext)?.collections ?? [];
}

/** Cards for the collections just created, placed first in the dashboard's Recent collections grid. */
export function CreatedCollectionCards({ existingIds }: { existingIds: string[] }) {
  const created = useCreatedCollections();
  const known = new Set(existingIds);

  return (
    <>
      {created
        .filter((collection) => !known.has(collection.id))
        .map((collection) => (
          <CollectionCard key={collection.id} collection={collection} />
        ))}
    </>
  );
}
