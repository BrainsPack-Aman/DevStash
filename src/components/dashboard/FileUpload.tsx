"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, UploadCloud, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  allowedExtensions,
  checkFile,
  formatBytes,
  UPLOAD_KINDS,
  type UploadedFile,
  type UploadKind,
  type UploadResponse,
} from "@/lib/file-types";

interface FileUploadProps {
  kind: UploadKind;
  /** The finished upload, or null while there is none. */
  value: UploadedFile | null;
  onChange: (file: UploadedFile | null) => void;
  disabled?: boolean;
}

/** Sends the file to `/api/upload`, reporting progress; resolves with the parsed response. */
function sendUpload(
  kind: UploadKind,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<UploadResponse> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);

    request.open("POST", "/api/upload");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      try {
        resolve(JSON.parse(request.responseText) as UploadResponse);
      } catch {
        resolve({ success: false, error: "The upload failed. Please try again." });
      }
    };
    request.onerror = () => resolve({ success: false, error: "Could not reach the server. Check your connection." });
    request.onabort = () => resolve({ success: false, error: "Upload cancelled." });
    signal.addEventListener("abort", () => request.abort(), { once: true });
    request.send(form);
  });
}

/** Removes an upload that was never saved with an item. Failures are not shown: it is housekeeping. */
export function discardUpload(publicId: string): void {
  void fetch("/api/upload", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId }),
    keepalive: true,
  }).catch(() => {});
}

export default function FileUpload({ kind, value, onChange, disabled = false }: FileUploadProps) {
  const config = UPLOAD_KINDS[kind];
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingName, setPendingName] = useState("");

  // Free the preview and stop a running upload when the component goes away.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const accept = allowedExtensions(kind).map((ext) => `.${ext}`).join(",");
  const busy = disabled || uploading;

  async function handleFile(file: File | undefined) {
    if (!file || busy) return;
    setError(null);

    const check = checkFile(kind, file);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    const abort = new AbortController();
    abortRef.current = abort;
    setPendingName(file.name);
    setProgress(0);
    setUploading(true);
    // An image is previewed from the local file, so nothing private is fetched back.
    setPreviewUrl(kind === "image" ? URL.createObjectURL(file) : null);

    const result = await sendUpload(kind, file, setProgress, abort.signal);
    abortRef.current = null;
    setUploading(false);

    if (!result.success) {
      setPreviewUrl(null);
      if (!abort.signal.aborted) setError(result.error);
      return;
    }
    onChange(result.data);
  }

  function remove() {
    if (uploading) {
      abortRef.current?.abort();
      return;
    }
    if (value) discardUpload(value.publicId);
    setPreviewUrl(null);
    setError(null);
    onChange(null);
  }

  if (value || uploading) {
    const name = value?.fileName ?? pendingName;
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-3 rounded-md border p-3">
          {kind === "image" && previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local blob preview
            <img src={previewUrl} alt="" className="size-14 shrink-0 rounded object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded bg-muted">
              <FileText className="size-6 text-muted-foreground" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm font-medium" title={name}>
              {name}
            </p>
            {value ? (
              <p className="text-xs text-muted-foreground">
                {value.format.toUpperCase()} · {formatBytes(value.fileSize)}
              </p>
            ) : (
              <div
                role="progressbar"
                aria-label="Upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="space-y-1"
              >
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
                </div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" aria-hidden />
                  {progress < 100 ? `Uploading… ${progress}%` : "Processing…"}
                </p>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={remove}
            disabled={disabled}
            aria-label={uploading ? "Cancel upload" : "Remove file"}
          >
            <X className="size-4" />
          </Button>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={`Choose or drop ${kind === "image" ? "an image" : "a file"}`}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-md border-2 border-dashed px-4 py-8 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
          dragging ? "border-primary bg-primary/5" : "hover:bg-muted/40"
        } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
      >
        <UploadCloud className="size-7 text-muted-foreground" aria-hidden />
        <p className="text-sm">
          Drag {kind === "image" ? "an image" : "a file"} here or <span className="text-primary">browse</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {allowedExtensions(kind).map((ext) => `.${ext}`).join(" ")} · up to {formatBytes(config.maxBytes)}
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
