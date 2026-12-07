import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { auth } from "@/auth";
import { CollectionOptionsProvider } from "@/components/dashboard/CollectionOptions";
import { CreatedCollectionsProvider } from "@/components/dashboard/CreatedCollections";
import { CreatedItemsProvider } from "@/components/dashboard/CreatedItems";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { ItemDrawerProvider } from "@/components/dashboard/ItemDrawer";
import { SESSION_ENDED_PATH } from "@/lib/auth-routes";
import { getAllCollections } from "@/lib/db/collections";
import { getFavoriteItems, getSystemItemTypes } from "@/lib/db/items";
import { getBillingStatus } from "@/lib/db/payments";
import { SIDEBAR_FAVORITES_LIMIT } from "@/lib/sidebar-favorites";
import {
  SIDEBAR_COLLAPSED_COOKIE,
  SIDEBAR_SECTION_KEYS,
  sidebarSectionCookie,
  type SidebarSectionsOpen,
} from "@/lib/sidebar-cookie";

/**
 * The signed-in shell (top bar and sidebar) around a page. Rendered once by
 * `src/app/(app)/layout.tsx` for the dashboard, items and profile, inside a
 * Suspense boundary.
 */
export default async function AppShell({ children }: { children: React.ReactNode }) {
  // Read the request cookies first: that opts this layout out of prerendering
  // before any database query starts.
  const cookieStore = await cookies();
  // Reading the session uses random values, so it has to wait for a real request.
  await connection();
  // The proxy already turns signed-out visitors away; this also gives the user.
  const session = await auth();
  if (!session?.user?.email || !session.user.id) {
    redirect(SESSION_ENDED_PATH);
  }
  const { name, email, image } = session.user;
  const [itemTypes, collections, favoriteItems, billing] = await Promise.all([
    getSystemItemTypes(session.user.id),
    getAllCollections(session.user.id),
    getFavoriteItems(session.user.id, SIDEBAR_FAVORITES_LIMIT),
    getBillingStatus(session.user.id),
  ]);
  const initialCollapsed = cookieStore.get(SIDEBAR_COLLAPSED_COOKIE)?.value === "true";
  const initialSectionsOpen = Object.fromEntries(
    SIDEBAR_SECTION_KEYS.map((key) => [key, cookieStore.get(sidebarSectionCookie(key))?.value !== "false"]),
  ) as SidebarSectionsOpen;

  return (
    <CreatedItemsProvider>
      <CreatedCollectionsProvider>
      <CollectionOptionsProvider collections={collections.map(({ id, name }) => ({ id, name }))}>
      <ItemDrawerProvider>
      <DashboardShell
        initialCollapsed={initialCollapsed}
        initialSectionsOpen={initialSectionsOpen}
        itemTypes={itemTypes}
        collections={collections}
        favoriteItems={favoriteItems}
        user={{ name: name ?? null, email, image: image ?? null, isPro: billing?.isPro ?? false }}
      >
        {children}
      </DashboardShell>
      </ItemDrawerProvider>
      </CollectionOptionsProvider>
      </CreatedCollectionsProvider>
    </CreatedItemsProvider>
  );
}
