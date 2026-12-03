"use client";

import { useActionState, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { setPassword } from "@/actions/profile";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";

// For accounts without a password (GitHub only): a button that opens a form
// with a new password and its confirmation. On success the profile page
// re-renders with Change password instead, so a toast confirms the change.
export default function SetPasswordForm() {
  const [state, formAction, pending] = useActionState(setPassword, null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state?.success) {
      toast.success("Password set. You can now sign in with your email and password.");
    }
  }, [state]);

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <KeyRound data-icon="inline-start" />
        Set password
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      noValidate
      className="max-w-sm animate-in fade-in slide-in-from-top-1 space-y-3 duration-200 motion-reduce:animate-none"
    >
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        revealable
        autoFocus
        error={state?.fieldErrors?.password}
      />
      <FormField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        error={state?.fieldErrors?.confirmPassword}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save password"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
