"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import CodeEditor from "@/components/dashboard/CodeEditor";
import CollectionPicker from "@/components/dashboard/CollectionPicker";
import MarkdownEditor from "@/components/dashboard/MarkdownEditor";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateItem } from "@/actions/items";
import { formatLongDate } from "@/lib/format";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import { parseTags } from "@/lib/item-schemas";
import { itemTintStyle } from "@/lib/item-type-colors";
import type { FieldErrors } from "@/types/auth";
import type { ItemDetail } from "@/types/dashboard";

const CONTENT_TYPES = ["snippet", "prompt", "command", "note"];
const LANGUAGE_TYPES = ["snippet", "command"];
const URL_TYPES = ["link"];

const textareaClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

interface ItemEditFormProps {
  item: ItemDetail;
  onCancel: () => void;
  onSaved: (item: ItemDetail) => void;
}

export default function ItemEditForm({ item, onCancel, onSaved }: ItemEditFormProps) {
  const typeName = item.type.name.toLowerCase();
  const showContent = CONTENT_TYPES.includes(typeName);
  const showLanguage = LANGUAGE_TYPES.includes(typeName);
  const showUrl = URL_TYPES.includes(typeName);

  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [content, setContent] = useState(item.content ?? "");
  const [language, setLanguage] = useState(item.language ?? "");
  const [url, setUrl] = useState(item.url ?? "");
  const [tags, setTags] = useState(item.tags.join(", "));
  const [collectionIds, setCollectionIds] = useState(() => item.collections.map((collection) => collection.id));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await safeAction(() =>
        updateItem(item.id, {
          title,
          description,
          content: showContent ? content : item.content,
          language: showLanguage ? language : item.language,
          url: showUrl ? url : item.url,
          tags: parseTags(tags),
          collectionIds,
        }),
      );

      if (!result.success) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }

      toast.success("Item saved.", { toasterId: ITEM_TOASTER_ID });
      onSaved(result.data);
    });
  }

  return (
    <>
      <SheetHeader className="gap-2 p-5 pr-12">
        <SheetTitle className="heading text-xl">Edit item</SheetTitle>
        <span
          className="text-item inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
          style={itemTintStyle(item.type.color)}
        >
          <ItemTypeIcon iconName={item.type.icon} className="size-3.5" />
          {item.type.name}
        </span>
        <SheetDescription className="sr-only">Edit the details of {item.title}</SheetDescription>
      </SheetHeader>

      <div className="flex items-center gap-2 border-y px-5 py-2">
        <Button size="sm" onClick={save} disabled={pending || !title.trim()}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>

      <form
        className="flex-1 space-y-4 overflow-y-auto px-5 pb-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) save();
        }}
      >
        <Field label="Title" htmlFor="item-title" error={errors.title}>
          <Input id="item-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>

        <Field label="Description" htmlFor="item-description" error={errors.description}>
          <textarea
            id="item-description"
            rows={3}
            className={textareaClass}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>

        {showUrl && (
          <Field label="URL" htmlFor="item-url" error={errors.url}>
            <Input id="item-url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
        )}

        {showLanguage && (
          <Field label="Language" htmlFor="item-language" error={errors.language}>
            <Input id="item-language" value={language} onChange={(e) => setLanguage(e.target.value)} />
          </Field>
        )}

        {showContent && (
          <Field label="Content" htmlFor="item-content" error={errors.content}>
            {showLanguage ? (
              <CodeEditor
                id="item-content"
                value={content}
                language={language}
                fallbackLanguage={typeName === "command" ? "bash" : "plaintext"}
                onChange={setContent}
              />
            ) : (
              <MarkdownEditor id="item-content" value={content} onChange={setContent} />
            )}
          </Field>
        )}

        <Field label="Tags" htmlFor="item-tags" error={errors.tags} hint="Separate tags with commas.">
          <Input id="item-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>

        <div className="space-y-1.5">
          <p id="item-collections-label" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Collections
          </p>
          <CollectionPicker
            value={collectionIds}
            onChange={setCollectionIds}
            disabled={pending}
            labelledBy="item-collections-label"
          />
          {errors.collectionIds && <p className="text-xs text-destructive">{errors.collectionIds}</p>}
        </div>
        <ReadOnly label="Created">{formatLongDate(item.createdAt)}</ReadOnly>
        <ReadOnly label="Updated">{formatLongDate(item.updatedAt)}</ReadOnly>
      </form>
    </>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

function ReadOnly({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="text-sm">{children}</p>
    </div>
  );
}
