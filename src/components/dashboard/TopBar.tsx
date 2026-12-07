"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FolderPlus, Menu, Plus, Search, Star } from "lucide-react";

import Logo from "@/components/dashboard/Logo";
import NewCollectionDialog from "@/components/dashboard/NewCollectionDialog";
import NewItemDialog from "@/components/dashboard/NewItemDialog";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { DASHBOARD_PATH, FAVORITES_PATH, SEARCH_PATH } from "@/lib/auth-routes";
import { Input } from "@/components/ui/input";

interface TopBarProps {
  onOpenMobileSidebar: () => void;
}

/** How long typing must pause before the search runs. Enter searches at once. */
const SEARCH_DEBOUNCE_MS = 400;

function searchUrl(query: string) {
  return `${SEARCH_PATH}?q=${encodeURIComponent(query)}`;
}

/** The last page visited that is not the search results: where emptying the search box goes back to. */
function usePageBeforeSearch() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const [page, setPage] = useState(DASHBOARD_PATH);
  if (pathname !== SEARCH_PATH && page !== here) setPage(here);
  return page;
}

function SearchField({ returnTo, className = "" }: { returnTo: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The box shows the search being viewed, and is empty on every other page.
  const urlQuery = pathname === SEARCH_PATH ? (searchParams.get("q") ?? "") : "";
  const [value, setValue] = useState(urlQuery);
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);
  // The query this box last sent to the URL; its arrival must not overwrite what was typed since.
  const [sentQuery, setSentQuery] = useState<string | null>(null);
  if (syncedQuery !== urlQuery) {
    setSyncedQuery(urlQuery);
    if (urlQuery !== sentQuery) setValue(urlQuery);
    setSentQuery(null);
  }

  // Search once typing pauses; an emptied box goes back to the page the search started from (off the
  // results page both are empty, so nothing happens). Already on the results page the URL is
  // replaced, so the back button is not filled with one entry per pause.
  useEffect(() => {
    const query = value.trim();
    if (query === urlQuery) return;
    const timer = setTimeout(() => {
      setSentQuery(query);
      const url = query ? searchUrl(query) : returnTo;
      if (pathname === SEARCH_PATH) router.replace(url);
      else router.push(url);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, urlQuery, pathname, returnTo, router]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = value.trim();
    if (query !== urlQuery) router.push(query ? searchUrl(query) : returnTo);
  }

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        name="q"
        aria-label="Search"
        placeholder="Search anything..."
        maxLength={100}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-9 pl-9"
      />
    </form>
  );
}

export default function TopBar({ onOpenMobileSidebar }: TopBarProps) {
  const [newItemOpen, setNewItemOpen] = useState(false);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const returnTo = usePageBeforeSearch();

  return (
    <header className="border-b bg-header-surface px-4 md:px-6">
      <div className="flex h-16 items-center gap-2 md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
        <Logo />

        <SearchField returnTo={returnTo} className="mx-auto hidden w-full max-w-md md:block" />

        <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
          <ThemeSelector />
          <ThemeToggle />
          <Link
            href={FAVORITES_PATH}
            aria-label="Favorites"
            title="Favorites"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <Star />
          </Link>
          <Button
            variant="outline"
            size="icon"
            aria-label="New collection"
            className="lg:hidden"
            onClick={() => setNewCollectionOpen(true)}
          >
            <FolderPlus />
          </Button>
          <Button variant="outline" className="hidden lg:inline-flex" onClick={() => setNewCollectionOpen(true)}>
            <FolderPlus />
            New collection
          </Button>
          <Button size="icon" aria-label="New item" className="lg:hidden" onClick={() => setNewItemOpen(true)}>
            <Plus />
          </Button>
          <Button className="hidden lg:inline-flex" onClick={() => setNewItemOpen(true)}>
            <Plus />
            New item
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open sidebar"
            className="md:hidden"
            onClick={onOpenMobileSidebar}
          >
            <Menu />
          </Button>
        </div>
      </div>

      <div className="pb-3 md:hidden">
        <SearchField returnTo={returnTo} />
      </div>

      <NewCollectionDialog open={newCollectionOpen} onOpenChange={setNewCollectionOpen} />
      <NewItemDialog open={newItemOpen} onOpenChange={setNewItemOpen} />
    </header>
  );
}
