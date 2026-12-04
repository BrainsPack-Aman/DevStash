import { cache, Suspense } from "react";
import { connection } from "next/server";

import CollectionCard from "@/components/dashboard/CollectionCard";
import { CreatedCollectionCards } from "@/components/dashboard/CreatedCollections";
import { CreatedItemCards } from "@/components/dashboard/CreatedItemCards";
import DashboardSection from "@/components/dashboard/DashboardSection";
import ItemCard from "@/components/dashboard/ItemCard";
import { ItemDrawerProvider } from "@/components/dashboard/ItemDrawer";
import StatsCards from "@/components/dashboard/StatsCards";
import TypingHeading from "@/components/dashboard/TypingHeading";
import { getCollectionStats, getRecentCollections } from "@/lib/db/collections";
import { getItemStats, getPinnedItems, getRecentItems } from "@/lib/db/items";
import { requireUser, requireUserId } from "@/lib/session-user";
import { getWelcomeMessages } from "@/lib/welcome-messages";

// Shared by the heading and the stats cards, so a request counts only once.
const getDashboardStats = cache(async (userId: string) => {
  const [itemStats, collectionStats] = await Promise.all([getItemStats(userId), getCollectionStats(userId)]);
  return { ...itemStats, ...collectionStats };
});

async function WelcomeHeading() {
  await connection();
  const user = await requireUser();
  const stats = await getDashboardStats(user.id);
  return <TypingHeading messages={getWelcomeMessages(firstNameOf(user), stats)} />;
}

async function DashboardStatsCards() {
  await connection();
  return <StatsCards stats={await getDashboardStats(await requireUserId())} />;
}

async function RecentCollections() {
  await connection();
  const recentCollections = await getRecentCollections(await requireUserId());
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <CreatedCollectionCards existingIds={recentCollections.map((collection) => collection.id)} />
      {recentCollections.map((collection, index) => (
        <CollectionCard key={collection.id} collection={collection} index={index} />
      ))}
    </div>
  );
}

async function PinnedItems() {
  await connection();
  const pinnedItems = await getPinnedItems(await requireUserId());
  if (pinnedItems.length === 0) return null;

  return (
    <DashboardSection title="Pinned items" description="Your go-to snippets, prompts and notes.">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pinnedItems.map((item, index) => (
          <ItemCard key={item.id} item={item} index={index} />
        ))}
      </div>
    </DashboardSection>
  );
}

async function RecentItems() {
  await connection();
  const recentItems = await getRecentItems(await requireUserId());
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <CreatedItemCards existingIds={recentItems.map((item) => item.id)} />
      {recentItems.map((item, index) => (
        <ItemCard key={item.id} item={item} index={index} />
      ))}
    </div>
  );
}

function CardsSkeleton({ count, className }: { count: number; className: string }) {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}

// The greeting uses the first word of the name, or the part of the email before the "@".
function firstNameOf(user: { name?: string | null; email?: string | null }): string {
  return user.name?.trim().split(/\s+/)[0] || user.email?.split("@")[0] || "there";
}

export default function DashboardPage() {
  return (
    <ItemDrawerProvider>
    <div className="mx-auto max-w-6xl space-y-10">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <Suspense fallback={<div className="h-9 w-72 max-w-full animate-pulse rounded-md bg-card" />}>
          <WelcomeHeading />
        </Suspense>
        <p className="text-muted-foreground">Everything you need, right where you left it.</p>
      </header>

      <Suspense fallback={<div className="h-[74px] animate-pulse rounded-xl border bg-card" />}>
        <DashboardStatsCards />
      </Suspense>

      <DashboardSection
        title="Recent collections"
        description="Spaces for the things you want to keep close."
        viewAllHref="/collections"
      >
        <Suspense
          fallback={
            <CardsSkeleton
              count={6}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
            />
          }
        >
          <RecentCollections />
        </Suspense>
      </DashboardSection>

      <Suspense fallback={null}>
        <PinnedItems />
      </Suspense>

      <DashboardSection title="Recent items" description="Pick up where you left off.">
        <Suspense
          fallback={
            <CardsSkeleton
              count={6}
              className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
            />
          }
        >
          <RecentItems />
        </Suspense>
      </DashboardSection>
    </div>
    </ItemDrawerProvider>
  );
}
