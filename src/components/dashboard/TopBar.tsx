"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FolderPlus, Menu, Plus, Search, Star } from "lucide-react";

import Logo from "@/components/dashboard/Logo";
import NewCollectionDialog from "@/components/dashboard/NewCollectionDialog";
import NewItemDialog from "@/components/dashboard/NewItemDialog";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { FAVORITES_PATH, SEARCH_PATH } from "@/lib/auth-routes";
import { Input } from "@/components/ui/input";

interface TopBarProps {
  onOpenMobileSidebar: () => void;
}

function SearchField({ className = "" }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The box shows the search being viewed, and is empty on every other page.
  const urlQuery = pathname === SEARCH_PATH ? (searchParams.get("q") ?? "") : "";
  const [value, setValue] = useState(urlQuery);
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);
  if (syncedQuery !== urlQuery) {
    setSyncedQuery(urlQuery);
    setValue(urlQuery);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = value.trim();
    if (query) router.push(`${SEARCH_PATH}?q=${encodeURIComponent(query)}`);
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

  return (
    <header className="border-b bg-header-surface px-4 md:px-6">
      <div className="flex h-16 items-center gap-2 md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
        <Logo />

        <SearchField className="mx-auto hidden w-full max-w-md md:block" />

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
        <SearchField />
      </div>

      <NewCollectionDialog open={newCollectionOpen} onOpenChange={setNewCollectionOpen} />
      <NewItemDialog open={newItemOpen} onOpenChange={setNewItemOpen} />
    </header>
  );
}
