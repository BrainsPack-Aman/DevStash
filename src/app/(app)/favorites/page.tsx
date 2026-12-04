import { Suspense } from "react";
import { connection } from "next/server";
import { Star } from "lucide-react";

import { FavoriteCollectionRow, FavoriteItemRow } from "@/components/dashboard/FavoriteRows";
import { ItemDrawerProvider } from "@/components/dashboard/ItemDrawer";
import { getFavoriteCollections } from "@/lib/db/collections";
import { getFavoriteItems } from "@/lib/db/items";
import { requireUserId } from "@/lib/session-user";

export const metadata = { title: "Favorites · DevStash" };

function FavoritesSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h2 className="flex items-baseline gap-2 border-b px-2 pb-1 font-mono text-xs tracking-wide text-muted-foreground uppercase">
        {title}
        <span>({count})</span>
      </h2>
      {count === 0 ? (
        <p className="px-2 py-1 font-mono text-sm text-muted-foreground">None yet.</p>
      ) : (
        <ul className="divide-y divide-border/50">{children}</ul>
      )}
    </section>
  );
}

async function Favorites() {
  await connection();
  const userId = await requireUserId();
  const [items, collections] = await Promise.all([getFavoriteItems(userId), getFavoriteCollections(userId)]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading flex items-center gap-3 text-2xl">
          <Star className="size-6" />
          Favorites
        </h1>
        <p className="text-muted-foreground">
          {items.length + collections.length} {items.length + collections.length === 1 ? "favorite" : "favorites"}
        </p>
      </header>

      {items.length === 0 && collections.length === 0 ? (
        <div className="flex min-h-[50vh] animate-in flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-card/50 p-8 text-center fade-in duration-500 motion-reduce:animate-none">
          <Star className="size-8 text-muted-foreground" />
          <h2 className="heading text-lg">No favorites yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">Items and collections you favorite show up here.</p>
        </div>
      ) : (
        <div className="animate-in space-y-6 fade-in duration-500 motion-reduce:animate-none">
          <FavoritesSection title="Items" count={items.length}>
            {items.map((item) => (
              <FavoriteItemRow key={item.id} item={item} />
            ))}
          </FavoritesSection>
          <FavoritesSection title="Collections" count={collections.length}>
            {collections.map((collection) => (
              <FavoriteCollectionRow key={collection.id} collection={collection} />
            ))}
          </FavoritesSection>
        </div>
      )}
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-1" aria-busy="true" aria-label="Loading">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-7 animate-pulse rounded bg-muted" />
          ))}
        </div>
      }
    >
      <ItemDrawerProvider>
        <Favorites />
      </ItemDrawerProvider>
    </Suspense>
  );
}
