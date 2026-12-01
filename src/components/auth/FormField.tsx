"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";

interface FormFieldProps extends React.ComponentProps<"input"> {
  label: string;
  error?: string;
}

// A labelled input. Its validation message shares the label's line, so errors
// never make the form taller.
export default function FormField({ label, error, ...props }: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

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
      <Input
        id={id}
        className="h-(--auth-field) px-3"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
    </div>
  );
}
