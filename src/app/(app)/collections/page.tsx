import { Suspense } from "react";
import { connection } from "next/server";
import { Folder } from "lucide-react";

import CollectionCard from "@/components/dashboard/CollectionCard";
import { CreatedCollectionCards } from "@/components/dashboard/CreatedCollections";
import { getAllCollections } from "@/lib/db/collections";
import { requireUserId } from "@/lib/session-user";

async function Collections({ favoritesOnly }: { favoritesOnly: boolean }) {
  await connection();
  const all = await getAllCollections(await requireUserId());
  const collections = favoritesOnly ? all.filter((collection) => collection.isFavorite) : all;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading flex items-center gap-3 text-2xl">
          <Folder className="size-6" />
          {favoritesOnly ? "Favorite collections" : "Collections"}
        </h1>
        <p className="text-muted-foreground">
          {collections.length} {collections.length === 1 ? "collection" : "collections"}
        </p>
      </header>

      {collections.length === 0 && favoritesOnly ? (
        <EmptyState title="No favorite collections yet" text="Favorite a collection and it will show up here." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {/* Collections created in this session, until the refreshed list has them. */}
          {!favoritesOnly && <CreatedCollectionCards existingIds={collections.map((collection) => collection.id)} />}
          {collections.map((collection, index) => (
            <CollectionCard key={collection.id} collection={collection} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[50vh] animate-in flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-card/50 p-8 text-center fade-in duration-500 motion-reduce:animate-none">
      <Folder className="size-8 text-muted-foreground" />
      <h2 className="heading text-lg">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

export default function CollectionsPage({ searchParams }: PageProps<"/collections">) {
  return (
    <Suspense fallback={<CollectionsSkeleton />}>
      <CollectionsFromSearchParams searchParams={searchParams} />
    </Suspense>
  );
}

async function CollectionsFromSearchParams({ searchParams }: { searchParams: PageProps<"/collections">["searchParams"] }) {
  const { filter } = await searchParams;
  return <Collections favoritesOnly={filter === "favorites"} />;
}

function CollectionsSkeleton() {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
