"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button } from "@/components/ui/button";

const MAX_HEIGHT = 400;
const MIN_HEIGHT = 120;

type Tab = "write" | "preview";

interface MarkdownEditorProps {
  value: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  id?: string;
}

export default function MarkdownEditor({ value, readOnly = false, onChange, id }: MarkdownEditorProps) {
  // Viewing opens on Preview; editing opens on Write. Both can switch.
  const [tab, setTab] = useState<Tab>(readOnly ? "preview" : "write");
  const [copied, setCopied] = useState(false);
  const active: Tab = tab;
  const lines = value.split("\n").length;
  const writeHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, lines * 20 + 24));

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked by the browser; nothing useful to show.
    }
  }

  return (
    <div className="overflow-hidden rounded-md border border-white/10 bg-[#1e1e1e] text-white">
      <div className="flex items-center justify-between bg-[#2d2d2d] px-3 py-1">
        <div className="flex items-center gap-1" role="tablist" aria-label="Markdown view">
          {(["write", "preview"] as const).map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={active === name}
              onClick={() => setTab(name)}
              className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                active === name ? "bg-white/10 text-white" : "text-white/50 hover:text-white/80"
              }`}
            >
              {name === "write" && readOnly ? "Markdown" : name}
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-white/70 hover:bg-white/10 hover:text-white"
          onClick={copy}
          disabled={!value}
          aria-label={copied ? "Copied" : "Copy markdown"}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </Button>
      </div>

      {active === "write" ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          readOnly={readOnly}
          spellCheck={false}
          placeholder="Write markdown…"
          style={{ height: writeHeight }}
          className="dark-scroll block w-full resize-none bg-transparent p-3 font-mono text-[13px] leading-5 text-white outline-none placeholder:text-white/30"
        />
      ) : (
        <div className="dark-scroll overflow-y-auto p-4" style={{ maxHeight: MAX_HEIGHT }}>
          {value.trim() ? (
            <div className="markdown-preview">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-sm text-white/40">Nothing to preview.</p>
          )}
        </div>
      )}
    </div>
  );
}
