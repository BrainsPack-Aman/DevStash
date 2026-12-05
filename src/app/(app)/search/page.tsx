import { Suspense } from "react";
import { connection } from "next/server";
import { Search } from "lucide-react";

import CollectionCard from "@/components/dashboard/CollectionCard";
import ItemCard from "@/components/dashboard/ItemCard";
import { SEARCH_QUERY_MAX, searchCollections } from "@/lib/db/collections";
import { searchItems } from "@/lib/db/items";
import { requireUserId } from "@/lib/session-user";

export const metadata = { title: "Search · DevStash" };

async function Results({ query }: { query: string }) {
  await connection();
  const userId = await requireUserId();
  const [items, collections] = await Promise.all([searchItems(userId, query), searchCollections(userId, query)]);
  const total = items.length + collections.length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading flex min-w-0 items-center gap-3 text-2xl">
          <Search className="size-6 shrink-0" />
          <span className="min-w-0 break-words">Search results for &ldquo;{query}&rdquo;</span>
        </h1>
        <p className="text-muted-foreground">
          {total} {total === 1 ? "result" : "results"}
        </p>
      </header>

      {total === 0 ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-card/50 p-8 text-center">
          <Search className="size-8 text-muted-foreground" />
          <h2 className="heading text-lg">Nothing found</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            No item or collection matches your search. Try a different word.
          </p>
        </div>
      ) : (
        <>
          {collections.length > 0 && (
            <section className="space-y-3" aria-label="Matching collections">
              <h2 className="font-mono text-xs tracking-wide text-muted-foreground uppercase">
                Collections ({collections.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {collections.map((collection, index) => (
                  <CollectionCard key={collection.id} collection={collection} index={index} />
                ))}
              </div>
            </section>
          )}
          {items.length > 0 && (
            <section className="space-y-3" aria-label="Matching items">
              <h2 className="font-mono text-xs tracking-wide text-muted-foreground uppercase">
                Items ({items.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {items.map((item, index) => (
                  <ItemCard key={item.id} item={item} index={index} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

async function ResultsFromSearchParams({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, SEARCH_QUERY_MAX) ?? "";

  if (!query) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-6xl flex-col items-center justify-center gap-3 text-center">
        <Search className="size-8 text-muted-foreground" />
        <h1 className="heading text-lg">Search your stash</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Type in the search box above to find items and collections.
        </p>
      </div>
    );
  }
  return <Results query={query} />;
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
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
      <ResultsFromSearchParams searchParams={searchParams} />
    </Suspense>
  );
}
