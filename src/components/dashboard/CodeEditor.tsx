"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

// Monaco only runs in the browser, so it is loaded on demand and never rendered on the server.
const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <div className="h-24 animate-pulse bg-[#1e1e1e]" aria-hidden />,
});

const THEME = "devstash-dark";
const LINE_HEIGHT = 20;
const PADDING = 12;
const MIN_HEIGHT = 80;
const MAX_HEIGHT = 400;

const LANGUAGE_ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  py: "python",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  yml: "yaml",
  md: "markdown",
  "c++": "cpp",
  "c#": "csharp",
  rs: "rust",
  rb: "ruby",
  golang: "go",
};

function monacoLanguage(language: string): string {
  const key = language.trim().toLowerCase();
  return LANGUAGE_ALIASES[key] ?? (key || "plaintext");
}

interface CodeEditorProps {
  value: string;
  language?: string | null;
  /** Label shown when no language is set, e.g. "bash" for commands. */
  fallbackLanguage?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  id?: string;
}

export default function CodeEditor({
  value,
  language,
  fallbackLanguage = "plaintext",
  readOnly = false,
  onChange,
  id,
}: CodeEditorProps) {
  const [copied, setCopied] = useState(false);
  const label = language?.trim() || fallbackLanguage;
  const lines = value.split("\n").length;
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, lines * LINE_HEIGHT + PADDING * 2));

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
    <div id={id} className="overflow-hidden rounded-md border border-white/10 bg-[#1e1e1e] text-white">
      <div className="flex items-center justify-between bg-[#2d2d2d] px-3 py-1.5">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-3 rounded-full bg-[#ff5f56]" />
          <span className="size-3 rounded-full bg-[#ffbd2e]" />
          <span className="size-3 rounded-full bg-[#27c93f]" />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-white/60">{label}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={copy}
            disabled={!value}
            aria-label={copied ? "Copied" : "Copy code"}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </Button>
        </div>
      </div>
      <MonacoEditor
        height={height}
        language={monacoLanguage(label)}
        value={value}
        theme={THEME}
        beforeMount={(monaco) => {
          monaco.editor.defineTheme(THEME, {
            base: "vs-dark",
            inherit: true,
            rules: [],
            colors: {
              "editor.background": "#1e1e1e",
              "scrollbar.shadow": "#00000000",
              "scrollbarSlider.background": "#ffffff22",
              "scrollbarSlider.hoverBackground": "#ffffff44",
              "scrollbarSlider.activeBackground": "#ffffff66",
            },
          });
        }}
        onChange={(next) => onChange?.(next ?? "")}
        options={{
          readOnly,
          domReadOnly: readOnly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          lineHeight: LINE_HEIGHT,
          fontSize: 13,
          padding: { top: PADDING / 2, bottom: PADDING / 2 },
          automaticLayout: true,
          wordWrap: "on",
          renderLineHighlight: readOnly ? "none" : "line",
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false },
          ariaLabel: "Code",
        }}
      />
    </div>
  );
}
