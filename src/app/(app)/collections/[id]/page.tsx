import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Folder, Star } from "lucide-react";

import CollectionActions from "@/components/dashboard/CollectionActions";
import CollectionItemCard from "@/components/dashboard/CollectionItemCard";
import { ItemDrawerProvider } from "@/components/dashboard/ItemDrawer";
import { getCollectionById } from "@/lib/db/collections";
import { getItemsByCollection, ITEM_LIST_LIMIT } from "@/lib/db/items";
import { requireUserId } from "@/lib/session-user";

async function CollectionItems({ id }: { id: string }) {
  await connection();
  const userId = await requireUserId();
  const [collection, { items, total }] = await Promise.all([
    getCollectionById(userId, id),
    getItemsByCollection(userId, id),
  ]);
  // Unknown, or someone else's.
  if (!collection) notFound();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="animate-in space-y-1 fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <Link
              href="/collections"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              All collections
            </Link>
            <h1 className="heading flex items-center gap-3 text-2xl">
              <Folder className="size-6 shrink-0" />
              <span className="truncate">{collection.name}</span>
              {collection.isFavorite && (
                <Star className="size-5 shrink-0 fill-favorite text-favorite" aria-label="Favorite" />
              )}
            </h1>
            {collection.description && <p className="text-muted-foreground">{collection.description}</p>}
            <p className="text-sm text-muted-foreground">
              {total} {total === 1 ? "item" : "items"}
              {total > items.length && ` · showing the newest ${ITEM_LIST_LIMIT}`}
            </p>
          </div>
          <CollectionActions collection={collection} />
        </div>
      </header>

      {items.length === 0 ? (
        <div className="flex min-h-[50vh] animate-in flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-card/50 p-8 text-center fade-in duration-500 motion-reduce:animate-none">
          <Folder className="size-8 text-muted-foreground" />
          <h2 className="heading text-lg">No items yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">Use Add items above, or pick this collection when you create or edit an item.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <CollectionItemCard key={item.id} collectionId={collection.id} item={item} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CollectionPage({ params }: PageProps<"/collections/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border bg-card" />
          ))}
        </div>
      }
    >
      <ItemDrawerProvider>
        <CollectionItemsFromParams params={params} />
      </ItemDrawerProvider>
    </Suspense>
  );
}

async function CollectionItemsFromParams({ params }: { params: PageProps<"/collections/[id]">["params"] }) {
  const { id } = await params;
  return <CollectionItems id={id} />;
}
