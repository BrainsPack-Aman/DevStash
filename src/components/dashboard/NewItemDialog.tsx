"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createItem } from "@/actions/items";
import { useAddCreatedItem } from "@/components/dashboard/CreatedItems";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NEW_ITEM_TYPES, parseTags, type NewItemTypeValue } from "@/lib/item-schemas";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { FieldErrors } from "@/types/auth";

const textareaClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

interface NewItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function NewItemDialog({ open, onOpenChange }: NewItemDialogProps) {
  const router = useRouter();
  const addCreatedItem = useAddCreatedItem();
  const [type, setType] = useState<NewItemTypeValue>("snippet");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState("");
  const [url, setUrl] = useState("");
  const [tags, setTags] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  const config = NEW_ITEM_TYPES.find((option) => option.value === type)!;

  function reset() {
    setType("snippet");
    setTitle("");
    setDescription("");
    setContent("");
    setLanguage("");
    setUrl("");
    setTags("");
    setErrors({});
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createItem({
        type,
        title,
        description,
        content,
        language,
        url,
        tags: parseTags(tags),
      });

      if (!result.success) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
        return;
      }

      toast.success("Item created.", { toasterId: ITEM_TOASTER_ID });
      onOpenChange(false);
      reset();
      // Show the card now; the refresh then brings the server-rendered lists up to date.
      addCreatedItem(result.data);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Keep the dialog up while the request is running.
        if (pending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New item</DialogTitle>
          <DialogDescription>Pick a type and fill in the details.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="grid gap-4">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Item type">
            {NEW_ITEM_TYPES.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={option.value === type ? "default" : "outline"}
                role="radio"
                aria-checked={option.value === type}
                onClick={() => {
                  setType(option.value);
                  setErrors({});
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>

          <Field label="Title" htmlFor="new-item-title" error={errors.title}>
            <Input id="new-item-title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          </Field>

          <Field label="Description" htmlFor="new-item-description" error={errors.description}>
            <textarea
              id="new-item-description"
              rows={2}
              className={textareaClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>

          {config.url && (
            <Field label="URL" htmlFor="new-item-url" error={errors.url}>
              <Input
                id="new-item-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                required
              />
            </Field>
          )}

          {config.language && (
            <Field label="Language" htmlFor="new-item-language" error={errors.language}>
              <Input id="new-item-language" value={language} onChange={(e) => setLanguage(e.target.value)} />
            </Field>
          )}

          {config.content && (
            <Field label="Content" htmlFor="new-item-content" error={errors.content}>
              <textarea
                id="new-item-content"
                rows={7}
                className={`${textareaClass} font-mono text-xs`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </Field>
          )}

          <Field label="Tags" htmlFor="new-item-tags" error={errors.tags} hint="Separate tags with commas.">
            <Input id="new-item-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
          </Field>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || !title.trim()}>
              {pending ? "Creating…" : "Create item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
