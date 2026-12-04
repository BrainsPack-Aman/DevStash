import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { CreatedItemCards } from "@/components/dashboard/CreatedItemCards";
import FileRow from "@/components/dashboard/FileRow";
import ItemCard from "@/components/dashboard/ItemCard";
import { ItemDrawerProvider } from "@/components/dashboard/ItemDrawer";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { itemColorVar, itemTintStyle } from "@/lib/item-type-colors";
import { requireUserId } from "@/lib/session-user";
import { getItemsByType, getSystemItemTypeBySlug, ITEM_LIST_LIMIT } from "@/lib/db/items";

async function ItemsOfType({ slug }: { slug: string }) {
  await connection();
  const userId = await requireUserId();
  const [type, { items, total }] = await Promise.all([getSystemItemTypeBySlug(slug), getItemsByType(userId, slug)]);
  // Any other slug is not an item type.
  if (!type) notFound();

  const typeName = type.name.toLowerCase();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading flex items-center gap-3 text-2xl">
          <ItemTypeIcon iconName={type.icon} className="text-item size-6" style={itemColorVar(type.color)} />
          {type.name}s
        </h1>
        <p className="text-muted-foreground">
          {total} {total === 1 ? typeName : `${typeName}s`}
          {total > items.length && ` · showing the newest ${ITEM_LIST_LIMIT}`}
        </p>
      </header>

      {items.length === 0 ? (
        <div className="flex min-h-[50vh] animate-in flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-card/50 p-8 text-center fade-in duration-500 motion-reduce:animate-none">
          <span
            className="flex size-14 items-center justify-center rounded-full"
            style={itemTintStyle(type.color)}
          >
            <ItemTypeIcon iconName={type.icon} className="text-item size-7" style={itemColorVar(type.color)} />
          </span>
          <h2 className="heading text-lg">No {typeName}s yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            When you add a {typeName}, it will show up here.
          </p>
        </div>
      ) : slug === "files" ? (
        // Files read like a drive: one row per file, not a grid of cards.
        <ul className="flex flex-col gap-2">
          <CreatedItemCards existingIds={items.map((item) => item.id)} typeName={type.name} variant="row" />
          {items.map((item, index) => (
            <FileRow key={item.id} item={item} index={index} />
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <CreatedItemCards existingIds={items.map((item) => item.id)} typeName={type.name} />
          {items.map((item, index) => (
            <ItemCard key={item.id} item={item} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ItemsTypePage({ params }: PageProps<"/items/[type]">) {
  return (
    <Suspense
      // Not tied to the type: reading params here would make the fallback itself wait for them.
      fallback={
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border bg-card" />
          ))}
        </div>
      }
    >
      <ItemDrawerProvider>
        <ItemsOfTypeFromParams params={params} />
      </ItemDrawerProvider>
    </Suspense>
  );
}

async function ItemsOfTypeFromParams({ params }: { params: PageProps<"/items/[type]">["params"] }) {
  const { type } = await params;
  return <ItemsOfType slug={type} />;
}
