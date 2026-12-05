"use client";

import { createContext, useCallback, useContext, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Pencil, Pin, Star } from "lucide-react";

import CodeEditor from "@/components/dashboard/CodeEditor";
import FileAttachment from "@/components/dashboard/FileAttachment";
import DeleteItemDialog from "@/components/dashboard/DeleteItemDialog";
import MarkdownEditor from "@/components/dashboard/MarkdownEditor";
import ItemEditForm from "@/components/dashboard/ItemEditForm";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { useFavoriteToggle } from "@/components/dashboard/useFavoriteToggle";
import { toast } from "sonner";

import { setItemFavorite, setItemPinned } from "@/actions/items";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import { formatLongDate } from "@/lib/format";
import { itemTintStyle } from "@/lib/item-type-colors";
import type { ItemDetail } from "@/types/dashboard";

type DrawerState =
  | { status: "closed" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; item: ItemDetail };

const OpenItemContext = createContext<((id: string) => void) | null>(null);
// Ids deleted in this session. Cards hide at once instead of waiting for the server refresh.
const DeletedItemsContext = createContext<ReadonlySet<string>>(new Set());

/** True when the item was just deleted from the drawer, so its card should disappear now. */
export function useIsItemDeleted(id: string): boolean {
  return useContext(DeletedItemsContext).has(id);
}

function isWebUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** Opens the item drawer for the given item id. Must be used inside `ItemDrawerProvider`. */
export function useOpenItem(): (id: string) => void {
  const open = useContext(OpenItemContext);
  if (!open) throw new Error("useOpenItem must be used inside ItemDrawerProvider");
  return open;
}

export function ItemDrawerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(new Set());
  const [state, setState] = useState<DrawerState>({ status: "closed" });
  const controller = useRef<AbortController | null>(null);

  const openItem = useCallback(async (id: string) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;

    setOpen(true);
    setState({ status: "loading" });

    try {
      const response = await fetch(`/api/items/${encodeURIComponent(id)}`, { signal: abort.signal });
      const body = await response.json();
      if (!response.ok || !body.success) {
        throw new Error(response.status === 404 ? "This item no longer exists." : "Could not load this item.");
      }
      setState({ status: "ready", item: body.data });
    } catch (error) {
      if (abort.signal.aborted) return;
      setState({
        status: "error",
        message: error instanceof Error && error.message ? error.message : "Could not load this item.",
      });
    }
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  function handleSaved(item: ItemDetail) {
    setState({ status: "ready", item });
    // Refresh the server-rendered card lists behind the drawer.
    router.refresh();
  }

  function handleFavoriteSaved(id: string, isFavorite: boolean) {
    // Keep the open item in step; the refresh the toggle starts updates the lists behind it.
    setState((current) =>
      current.status === "ready" && current.item.id === id
        ? { status: "ready", item: { ...current.item, isFavorite } }
        : current,
    );
  }

  function handlePinSaved(id: string, isPinned: boolean) {
    setState((current) =>
      current.status === "ready" && current.item.id === id
        ? { status: "ready", item: { ...current.item, isPinned } }
        : current,
    );
  }

  function handleDeleted(id: string) {
    setDeletedIds((previous) => new Set(previous).add(id));
    setOpen(false);
    setState({ status: "closed" });
    // The deleted card is gone from the server-rendered lists.
    router.refresh();
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) controller.current?.abort();
  }

  return (
    <OpenItemContext.Provider value={openItem}>
      <DeletedItemsContext.Provider value={deletedIds}>{children}</DeletedItemsContext.Provider>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          <DrawerBody
            state={state}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onFavoriteSaved={handleFavoriteSaved}
            onPinSaved={handlePinSaved}
          />
        </SheetContent>
      </Sheet>
    </OpenItemContext.Provider>
  );
}

function DrawerBody({
  state,
  onSaved,
  onDeleted,
  onFavoriteSaved,
  onPinSaved,
}: {
  state: DrawerState;
  onSaved: (item: ItemDetail) => void;
  onDeleted: (id: string) => void;
  onFavoriteSaved: (id: string, isFavorite: boolean) => void;
  onPinSaved: (id: string, isPinned: boolean) => void;
}) {
  // Keyed by id so edit mode never carries over to another item.
  if (state.status === "ready") {
    return (
      <ItemDetails
        key={state.item.id}
        item={state.item}
        onSaved={onSaved}
        onDeleted={onDeleted}
        onFavoriteSaved={onFavoriteSaved}
        onPinSaved={onPinSaved}
      />
    );
  }

  const isError = state.status === "error";
  return (
    <>
      <SheetHeader className="p-5 pr-12">
        <SheetTitle>{isError ? "Something went wrong" : "Loading item"}</SheetTitle>
        <SheetDescription className={isError ? undefined : "sr-only"}>
          {isError ? state.message : "Fetching the item details."}
        </SheetDescription>
      </SheetHeader>
      {!isError && <DrawerSkeleton />}
    </>
  );
}

function DrawerSkeleton() {
  return (
    <div className="space-y-5 px-5" aria-hidden>
      <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
      <div className="flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-8 w-16 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
      <div className="h-16 animate-pulse rounded bg-muted" />
      <div className="h-40 animate-pulse rounded bg-muted" />
      <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
    </div>
  );
}

function ItemDetails({
  item,
  onSaved,
  onDeleted,
  onFavoriteSaved,
  onPinSaved,
}: {
  item: ItemDetail;
  onSaved: (item: ItemDetail) => void;
  onDeleted: (id: string) => void;
  onFavoriteSaved: (id: string, isFavorite: boolean) => void;
  onPinSaved: (id: string, isPinned: boolean) => void;
}) {
  const router = useRouter();
  const [optimisticPinned, setOptimisticPinned] = useOptimistic(item.isPinned);
  const [pinPending, startPinTransition] = useTransition();

  function togglePin() {
    if (pinPending) return;
    const wanted = !optimisticPinned;
    startPinTransition(async () => {
      setOptimisticPinned(wanted);
      const result = await safeAction(() => setItemPinned(item.id, wanted));
      if (!result.success) {
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }
      toast.success(wanted ? "Item pinned." : "Item unpinned.", { toasterId: ITEM_TOASTER_ID });
      onPinSaved(item.id, result.data.isPinned);
      // The dashboard's pinned section and the cards' pin marks follow.
      router.refresh();
    });
  }

  const favorite = useFavoriteToggle({
    isFavorite: item.isFavorite,
    save: (wanted) => setItemFavorite(item.id, wanted),
    onSaved: (isFavorite) => onFavoriteSaved(item.id, isFavorite),
  });
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const copyValue = item.contentType === "URL" ? item.url : item.content;

  async function copy() {
    if (!copyValue) return;
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked by the browser; nothing useful to show.
    }
  }

  if (editing) {
    return (
      <ItemEditForm
        item={item}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          onSaved(saved);
        }}
      />
    );
  }

  return (
    <>
      <SheetHeader className="gap-2 p-5 pr-12">
        <SheetTitle className="heading text-xl">{item.title}</SheetTitle>
        <span
          className="text-item inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
          style={itemTintStyle(item.type.color)}
        >
          <ItemTypeIcon iconName={item.type.icon} className="size-3.5" />
          {item.type.name}
          {item.language && <span className="opacity-70">· {item.language}</span>}
        </span>
        <SheetDescription className="sr-only">Details for {item.title}</SheetDescription>
      </SheetHeader>

      <div className="flex items-center gap-1 border-y px-5 py-2">
        <Button variant="ghost" size="sm" aria-pressed={favorite.isFavorite} onClick={favorite.toggle}>
          <Star className={favorite.isFavorite ? "size-4 fill-favorite text-favorite" : "size-4"} />
          Favorite
        </Button>
        <Button variant="ghost" size="sm" aria-pressed={optimisticPinned} onClick={togglePin}>
          <Pin className={optimisticPinned ? "size-4 fill-current" : "size-4"} />
          Pin
        </Button>
        <Button variant="ghost" size="sm" onClick={copy} disabled={!copyValue}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Pencil className="size-4" />
          Edit
        </Button>
        <DeleteItemDialog itemId={item.id} title={item.title} onDeleted={() => onDeleted(item.id)} />
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6">
        {item.description && <Section title="Description">{item.description}</Section>}

        {item.contentType === "URL" && item.url && (
          <Section title="URL">
            {isWebUrl(item.url) ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline-offset-2 hover:underline"
              >
                {item.url}
              </a>
            ) : (
              // Not a web address (stored before only http and https were accepted): shown, never linked.
              <span className="break-all">{item.url}</span>
            )}
          </Section>
        )}

        {item.fileKind && (
          <Section title={item.fileKind === "image" ? "Image" : "File"}>
            <FileAttachment item={item} />
          </Section>
        )}

        {item.content && (
          <Section title="Content">
            {["snippet", "command"].includes(item.type.name.toLowerCase()) ? (
              <CodeEditor
                readOnly
                value={item.content}
                language={item.language}
                fallbackLanguage={item.type.name.toLowerCase() === "command" ? "bash" : "plaintext"}
              />
            ) : (
              <MarkdownEditor readOnly value={item.content} />
            )}
          </Section>
        )}

        {item.tags.length > 0 && (
          <Section title="Tags">
            <ul className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <li key={tag} className="max-w-full break-all rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                  #{tag}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {item.collections.length > 0 && (
          <Section title="Collections">
            <ul className="flex flex-wrap gap-1.5">
              {item.collections.map((collection) => (
                <li key={collection.id} className="rounded-md border px-2 py-0.5 text-xs">
                  {collection.name}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Created</dt>
            <dd>{formatLongDate(item.createdAt)}</dd>
            <dt className="text-muted-foreground">Updated</dt>
            <dd>{formatLongDate(item.updatedAt)}</dd>
          </dl>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h4>
      <div className="text-sm">{children}</div>
    </section>
  );
}
