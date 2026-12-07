"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

import { createFileItem, createItem, fetchLinkMetadata, suggestItemDetails } from "@/actions/items";
import CollectionPicker from "@/components/dashboard/CollectionPicker";
import { useAddCreatedItem } from "@/components/dashboard/CreatedItems";
import FileUpload, { discardUpload } from "@/components/dashboard/FileUpload";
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
import {
  applyGuess,
  applyLinkMetadata,
  clearGuesses,
  EMPTY_SMART_VALUES,
  guessItem,
  mergeSuggestion,
  normalizeUrl,
  type ItemGuess,
  type SmartSource,
  type SmartState,
  type SmartValues,
} from "@/lib/item-guess";
import { isAiExhausted, markAiExhausted, subscribeAiExhausted } from "@/lib/ai-session";
import { UPGRADE_PATH } from "@/lib/auth-routes";
import { ITEM_LIMITS, NEW_ITEM_TYPES, parseTags, UPLOAD_ITEM_TYPES, type NewItemTypeValue } from "@/lib/item-schemas";
import type { UploadedFile, UploadKind } from "@/lib/file-types";
import { safeAction } from "@/lib/safe-action";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { FieldErrors } from "@/types/auth";

const textareaClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/** Wait this long after typing stops before guessing; a paste guesses at once. */
const GUESS_DELAY_MS = 300;
/** Shorter text is not worth an AI call. */
const MIN_AI_CHARS = 8;

const EMPTY_STATE: SmartState = { values: EMPTY_SMART_VALUES, sources: {} };

const TOO_LARGE_ERROR = `That is too large to save. The limit is ${ITEM_LIMITS.content.toLocaleString("en-US")} characters.`;

interface NewItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function NewItemDialog({ open, onOpenChange }: NewItemDialogProps) {
  const router = useRouter();
  const addCreatedItem = useAddCreatedItem();
  const [pasted, setPasted] = useState("");
  const [state, setState] = useState<SmartState>(EMPTY_STATE);
  const [fetching, setFetching] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const aiExhausted = useSyncExternalStore(subscribeAiExhausted, isAiExhausted, () => false);
  // The AI cannot help in this dialog (not set up, or this item used its calls). The state is for the
  // screen; the ref below is what the timers check, since they must not read a stale value.
  const [aiStoppedShown, setAiStoppedShown] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  // Set when the type is File or Image: the paste box is replaced by an upload area.
  const [uploadKind, setUploadKind] = useState<UploadKind | null>(null);
  const [upload, setUpload] = useState<UploadedFile | null>(null);
  const [pending, startTransition] = useTransition();

  const guessTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Counts guesses, so a basic guess that arrives after the text changed is dropped.
  const guessId = useRef(0);
  const justPasted = useRef(false);
  // The AI draft of this dialog: sent with Create so the item uses up a free credit.
  const draftId = useRef<string | null>(null);
  // Set when the AI cannot help in this dialog (not set up, or this item used its calls).
  const aiStopped = useRef(false);
  const rulesGuess = useRef<ItemGuess | null>(null);
  const pageInfo = useRef<{ title: string | null; description: string | null } | null>(null);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });

  const { values, sources } = state;
  const config = NEW_ITEM_TYPES.find((option) => option.value === values.type)!;
  const hasGuesses = Object.values(sources).some((source) => source === "guess" || source === "ai");
  const tooLarge = pasted.length > ITEM_LIMITS.content;
  const sourceOf = (field: keyof SmartValues): SmartSource | undefined => sources[field];
  const pasteError = tooLarge ? TOO_LARGE_ERROR : values.type === "link" ? errors.url : errors.content;

  useEffect(
    () => () => {
      if (guessTimer.current) clearTimeout(guessTimer.current);
    },
    [],
  );

  function clearTimers() {
    if (guessTimer.current) clearTimeout(guessTimer.current);
  }

  /** Runs only when the user clicks "Fill with AI", so a credit is never reserved while they are still writing. */
  async function runAi(text: string, id: number, forcedType: NewItemTypeValue | undefined) {
    if (aiStopped.current || isAiExhausted() || text.trim().length < MIN_AI_CHARS) return;

    setAiBusy(true);
    const result = await safeAction(() =>
      suggestItemDetails({
        draftId: draftId.current ?? undefined,
        text,
        forcedType,
        linkMetadata: pageInfo.current ?? undefined,
      }),
    );
    // Keep the draft even if the text changed meanwhile, so the credit it reserved is not lost track of.
    if (result.success) draftId.current = result.data.draftId;
    if (id !== guessId.current) return;
    setAiBusy(false);

    if (!result.success) {
      const reason = "reason" in result ? result.reason : "failed";
      if (reason === "no-credits") {
        markAiExhausted();
      } else if (reason === "unavailable" || reason === "draft-limit" || reason === "unauthorized") {
        aiStopped.current = true;
        setAiStoppedShown(true);
      }
      // Rate limits and failures are silent: the rules' guess is already in the form.
      return;
    }

    const merged = mergeSuggestion(rulesGuess.current, result.data.suggestion);
    setState((previous) => applyGuess(previous, merged, "ai"));
  }

  function handleFillWithAi() {
    if (fetching || aiBusy || tooLarge) return;
    const typed = latest.current;
    const forcedType = typed.sources.type === "user" ? typed.values.type : undefined;
    void runAi(pasted, ++guessId.current, forcedType);
  }

  function runGuess(text: string, forced?: NewItemTypeValue) {
    const id = ++guessId.current;

    const typed = latest.current;
    const forcedType = forced ?? (typed.sources.type === "user" ? typed.values.type : undefined);
    const rules = text.length > ITEM_LIMITS.content ? null : guessItem(text, forcedType);

    rulesGuess.current = rules;
    pageInfo.current = null;
    setState((previous) => applyGuess(previous, rules));
    setFetching(false);
    setAiBusy(false);
    if (!rules) return;

    const url = rules.type === "link" ? rules.url : null;
    if (!url) return;

    // A link: read the page, so the form (and a later AI fill) gets its title and description.
    setFetching(true);
    void safeAction(() => fetchLinkMetadata(url)).then((result) => {
      if (id !== guessId.current) return;
      setFetching(false);
      if (result.success) {
        const merged = applyLinkMetadata(rules, result.data);
        rulesGuess.current = merged;
        pageInfo.current = { title: result.data.title, description: result.data.description };
        setState((previous) => applyGuess(previous, merged));
      }
    });
  }

  function handlePasteChange(text: string) {
    setPasted(text);
    setErrors({});
    if (guessTimer.current) clearTimeout(guessTimer.current);

    const delay = justPasted.current ? 0 : GUESS_DELAY_MS;
    justPasted.current = false;
    guessTimer.current = setTimeout(() => runGuess(text), delay);
  }

  function setField(field: "title" | "description" | "language" | "tags", value: string) {
    setState((previous) => {
      const sources = { ...previous.sources };
      // Typing locks a field against later guesses; emptying it hands it back to them.
      if (value) {
        sources[field] = "user";
      } else {
        delete sources[field];
      }
      return { values: { ...previous.values, [field]: value }, sources };
    });
  }

  /** Throws away an upload that was never saved with an item. */
  function dropUpload() {
    if (upload) discardUpload(upload.publicId);
    setUpload(null);
  }

  function chooseUploadKind(kind: UploadKind) {
    if (kind === uploadKind) return;
    dropUpload();
    setUploadKind(kind);
    setErrors({});
  }

  function handleUploaded(file: UploadedFile | null) {
    setUpload(file);
    setErrors({});
    // A new upload suggests its name as the title, unless the user already typed one.
    if (file && !values.title.trim()) setField("title", file.fileName.replace(/\.[^.]+$/, ""));
  }

  function chooseType(type: NewItemTypeValue) {
    if (uploadKind) {
      dropUpload();
      setUploadKind(null);
    }
    setState((previous) => ({
      values: { ...previous.values, type },
      sources: { ...previous.sources, type: "user" },
    }));
    setErrors({});
    // The other fields follow the chosen type.
    if (pasted.trim()) {
      if (guessTimer.current) clearTimeout(guessTimer.current);
      runGuess(pasted, type);
    }
  }

  function reset() {
    clearTimers();
    guessId.current++;
    draftId.current = null;
    aiStopped.current = false;
    setAiStoppedShown(false);
    rulesGuess.current = null;
    pageInfo.current = null;
    setPasted("");
    setUploadKind(null);
    setUpload(null);
    setState(EMPTY_STATE);
    setFetching(false);
    setAiBusy(false);
    setErrors({});
    setCollectionIds([]);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (uploadKind) {
      if (!upload) {
        setErrors({ file: "Upload a file first." });
        return;
      }
      const uploaded = upload;
      startTransition(async () => {
        const result = await safeAction(() =>
          createFileItem({
            kind: uploaded.kind,
            publicId: uploaded.publicId,
            title: values.title,
            description: values.description,
            tags: parseTags(values.tags),
            collectionIds,
          }),
        );
        if (!result.success) {
          setErrors(result.fieldErrors ?? {});
          toast.error(result.error, { toasterId: ITEM_TOASTER_ID });
          return;
        }
        toast.success("Item created.", { toasterId: ITEM_TOASTER_ID });
        onOpenChange(false);
        reset();
        addCreatedItem(result.data);
        router.refresh();
      });
      return;
    }

    if (tooLarge) return;
    const isLink = values.type === "link";

    startTransition(async () => {
      const result = await safeAction(() =>
        createItem(
          {
            type: values.type,
            title: values.title,
            description: values.description,
            content: isLink ? "" : pasted,
            language: values.language,
            // A bare domain was shown as a link, so send it with https:// as the guess did.
            url: isLink ? (normalizeUrl(pasted) ?? pasted.trim()) : "",
            tags: parseTags(values.tags),
            collectionIds,
          },
          draftId.current ?? undefined,
        ),
      );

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
        // Closing without saving: the uploaded file would be left behind, so remove it.
        if (!next) dropUpload();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New item</DialogTitle>
          <DialogDescription>
            Paste a link or snippet and the basics fill in by themselves. When you are done writing, click Fill
            with AI for the rest. Change anything you like.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="grid gap-4">
          {uploadKind && (
            <Field label={uploadKind === "image" ? "Image" : "File"} htmlFor="new-item-file" error={errors.file ?? errors.publicId}>
              <FileUpload kind={uploadKind} value={upload} onChange={handleUploaded} disabled={pending} />
            </Field>
          )}

          {!uploadKind && (<>
          <Field
            label="Paste a link or snippet"
            htmlFor="new-item-paste"
            error={pasteError}
            hint={fetching ? "Reading the page…" : aiBusy ? "Writing suggestions…" : undefined}
          >
            <textarea
              id="new-item-paste"
              rows={6}
              autoFocus
              className={`${textareaClass} font-mono text-xs`}
              value={pasted}
              placeholder="https://… or code, a command, a prompt or a note"
              onPaste={() => {
                justPasted.current = true;
              }}
              onChange={(event) => handlePasteChange(event.target.value)}
            />
          </Field>

          {aiExhausted ? (
            <div
              role="status"
              className="-mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs"
            >
              <p className="max-w-xs text-muted-foreground">
                You&apos;ve used your 5 free AI fills. Upgrade for unlimited AI fills. Basic autofill still works.
              </p>
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={() => {
                  dropUpload();
                  onOpenChange(false);
                  router.push(UPGRADE_PATH);
                }}
              >
                <Sparkles className="size-3.5" />
                Upgrade to Pro
              </Button>
            </div>
          ) : (
            <div className="-mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="max-w-xs text-[11px] text-muted-foreground">
                {aiStoppedShown
                  ? "AI fill is not available for this item. Basic autofill still works."
                  : "Your text is sent to an AI service only when you click Fill with AI."}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={aiStoppedShown || aiBusy || fetching || tooLarge || pasted.trim().length < MIN_AI_CHARS}
                onClick={handleFillWithAi}
              >
                <Sparkles className="size-3.5" />
                {aiBusy ? "Writing suggestions…" : "Fill with AI"}
              </Button>
            </div>
          )}

          </>)}

          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Type
              <Mark source={sourceOf("type")} />
            </p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Item type">
              {NEW_ITEM_TYPES.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={!uploadKind && option.value === values.type ? "default" : "outline"}
                  role="radio"
                  aria-checked={!uploadKind && option.value === values.type}
                  onClick={() => chooseType(option.value)}
                >
                  {option.label}
                </Button>
              ))}
              {UPLOAD_ITEM_TYPES.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={uploadKind === option.value ? "default" : "outline"}
                  role="radio"
                  aria-checked={uploadKind === option.value}
                  onClick={() => chooseUploadKind(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          <Field label="Title" htmlFor="new-item-title" error={errors.title} source={sourceOf("title")}>
            <Input
              id="new-item-title"
              value={values.title}
              onChange={(e) => setField("title", e.target.value)}
              required
            />
          </Field>

          <Field
            label="Description"
            htmlFor="new-item-description"
            error={errors.description}
            source={sourceOf("description")}
          >
            <textarea
              id="new-item-description"
              rows={2}
              className={textareaClass}
              value={values.description}
              onChange={(e) => setField("description", e.target.value)}
            />
          </Field>

          {!uploadKind && config.language && (
            <Field label="Language" htmlFor="new-item-language" error={errors.language} source={sourceOf("language")}>
              <Input
                id="new-item-language"
                value={values.language}
                onChange={(e) => setField("language", e.target.value)}
              />
            </Field>
          )}

          <Field
            label="Tags"
            htmlFor="new-item-tags"
            error={errors.tags}
            source={sourceOf("tags")}
            hint="Separate tags with commas."
          >
            <Input id="new-item-tags" value={values.tags} onChange={(e) => setField("tags", e.target.value)} />
          </Field>

          <div className="space-y-1.5">
            <p
              id="new-item-collections-label"
              className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              Collections
            </p>
            <CollectionPicker
              value={collectionIds}
              onChange={setCollectionIds}
              disabled={pending}
              labelledBy="new-item-collections-label"
            />
            {errors.collectionIds && <p className="text-xs text-destructive">{errors.collectionIds}</p>}
          </div>

          {hasGuesses && (
            <button
              type="button"
              className="w-fit text-xs text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => setState(clearGuesses)}
            >
              Clear suggestions
            </button>
          )}

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || tooLarge || !values.title.trim() || (uploadKind !== null && !upload)}>
              {pending ? "Creating…" : "Create item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The sparkle beside a field the rules or the AI filled in. */
function Mark({ source }: { source: SmartSource | undefined }) {
  if (source !== "guess" && source !== "ai") return null;
  const label = source === "ai" ? "Suggested by AI" : "Filled in for you";
  return (
    <span className="inline-flex items-center gap-1 normal-case text-primary" title={label}>
      <Sparkles className="size-3" aria-hidden />
      {source === "ai" ? <span className="text-[10px] font-medium">AI</span> : null}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  source,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  source?: SmartSource;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        {label}
        <Mark source={source} />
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
