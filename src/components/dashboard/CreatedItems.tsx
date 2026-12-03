"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

import type { ItemDetail } from "@/types/dashboard";

interface CreatedItemsValue {
  items: ItemDetail[];
  ids: ReadonlySet<string>;
  add: (item: ItemDetail) => void;
}

export const CreatedItemsContext = createContext<CreatedItemsValue | null>(null);

/**
 * Items created in this session. The lists are server-rendered, so a new item would only show
 * once the refresh finishes; these cards fill the gap and step aside when the server list has it.
 */
export function CreatedItemsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ItemDetail[]>([]);
  const add = useCallback((item: ItemDetail) => setItems((previous) => [item, ...previous]), []);
  const value = useMemo(() => ({ items, ids: new Set(items.map((item) => item.id)), add }), [items, add]);

  return <CreatedItemsContext.Provider value={value}>{children}</CreatedItemsContext.Provider>;
}

export function useAddCreatedItem(): (item: ItemDetail) => void {
  const context = useContext(CreatedItemsContext);
  if (!context) throw new Error("useAddCreatedItem must be used inside CreatedItemsProvider");
  return context.add;
}

/** True for an item created in this session, whose card is already on screen as a temporary one. */
export function useIsCreatedHere(id: string): boolean {
  return useContext(CreatedItemsContext)?.ids.has(id) ?? false;
}
