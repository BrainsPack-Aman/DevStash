"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useCreatedCollections } from "@/components/dashboard/CreatedCollections";
import Sidebar from "@/components/dashboard/Sidebar";
import TopBar from "@/components/dashboard/TopBar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { mergeCreatedCollections } from "@/lib/merge-collections";
import {
  writeSidebarCollapsedCookie,
  writeSidebarSectionCookie,
  type SidebarSectionKey,
  type SidebarSectionsOpen,
} from "@/lib/sidebar-cookie";
import type { SessionUser } from "@/types/auth";
import type { DashboardCollection, FavoriteItem, ItemType } from "@/types/dashboard";

interface DashboardShellProps {
  children: React.ReactNode;
  initialCollapsed: boolean;
  initialSectionsOpen: SidebarSectionsOpen;
  itemTypes: ItemType[];
  collections: DashboardCollection[];
  favoriteItems: FavoriteItem[];
  user: SessionUser;
}

export default function DashboardShell({
  children,
  initialCollapsed,
  initialSectionsOpen,
  itemTypes,
  collections: serverCollections,
  favoriteItems,
  user,
}: DashboardShellProps) {
  // Collections created in this session show at once, before the server list has caught up.
  const created = useCreatedCollections();
  const collections = useMemo(() => mergeCreatedCollections(serverCollections, created), [serverCollections, created]);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [sectionsOpen, setSectionsOpen] = useState(initialSectionsOpen);
  const [mobileOpen, setMobileOpen] = useState(false);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    writeSidebarCollapsedCookie(next);
  }

  function toggleSection(key: SidebarSectionKey) {
    const next = !sectionsOpen[key];
    setSectionsOpen((current) => ({ ...current, [key]: next }));
    writeSidebarSectionCookie(key, next);
  }

  return (
    <div className="flex h-screen flex-col">
      <TopBar onOpenMobileSidebar={() => setMobileOpen(true)} />
      <div className="flex flex-1 overflow-hidden">
        <div className="relative hidden shrink-0 md:block">
          <aside
            className={`h-full border-r bg-sidebar-surface transition-[width] duration-200 ${
              collapsed ? "w-14" : "w-64"
            }`}
          >
            <Sidebar
              collapsed={collapsed}
              sectionsOpen={sectionsOpen}
              onToggleSection={toggleSection}
              itemTypes={itemTypes}
              collections={collections}
              favoriteItems={favoriteItems}
              user={user}
            />
          </aside>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="absolute top-6 right-0 z-10 flex size-6 translate-x-1/2 items-center justify-center rounded-full border border-edge bg-card text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
        </div>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-64 gap-0 p-0 md:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Browse item types and collections
          </SheetDescription>
          <Sidebar
            sectionsOpen={sectionsOpen}
            onToggleSection={toggleSection}
            itemTypes={itemTypes}
            collections={collections}
            favoriteItems={favoriteItems}
            user={user}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
