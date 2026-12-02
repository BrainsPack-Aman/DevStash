"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";

interface FormFieldProps extends React.ComponentProps<"input"> {
  label: string;
  error?: string;
  // Adds an eye button that shows or hides the text. For new-password fields.
  revealable?: boolean;
}

// A labelled input. Its validation message shares the label's line, so errors
// never make the form taller.
export default function FormField({ label, error, revealable, type, ...props }: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const input = (
    <Input
      id={id}
      type={revealable && revealed ? "text" : type}
      className={revealable ? "h-(--auth-field) px-3 pr-10" : "h-(--auth-field) px-3"}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      {...props}
    />
  );

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="shrink-0 text-sm font-medium">
          {label}
        </label>
        {error && (
          <p id={errorId} className="min-w-0 text-right text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      {revealable ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setRevealed((current) => !current)}
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      ) : (
        input
      )}
    </div>
  );
}
