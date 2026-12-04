"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { KeyRound, X } from "lucide-react";

import { changePassword } from "@/actions/profile";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import type { ChangePasswordState } from "@/types/profile";

/**
 * Changing the password ends every session, this one included. So after the server accepts the
 * change, this browser signs in again with the new password in a request of its own, which sets the
 * new session cookie, and then the page is refreshed. The other devices stay signed out.
 */
async function signInAgain(email: string, password: string): Promise<void> {
  try {
    await signIn("credentials", { email: email.toLowerCase(), password, redirect: false });
  } catch (error) {
    // The next page then asks to sign in, which is the safe outcome.
    console.error("Signing in again after the password change failed:", error);
  }
}

// A neutral button that opens the change-password form. After a successful
// change the form closes and a short confirmation takes its place.
export default function ChangePasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (previous: ChangePasswordState | null, formData: FormData) => {
      const result = await changePassword(previous, formData);
      if (result.success) {
        await signInAgain(email, String(formData.get("password") ?? ""));
        router.refresh();
      }
      return result;
    },
    null,
  );
  const [wantsOpen, setWantsOpen] = useState(false);
  // The result already shown to the user; a newer successful result closes the form.
  const [seenState, setSeenState] = useState(state);
  const saved = state?.success === true && state !== seenState;
  const open = wantsOpen && !saved;
  // The result whose "password changed" note the user closed.
  const [dismissedState, setDismissedState] = useState(state);

  if (!open) {
    return (
      <div className="space-y-3">
        {saved && state !== dismissedState && (
          <p
            role="status"
            className="flex max-w-sm items-center justify-between gap-2 rounded-lg border border-edge bg-muted py-1.5 pr-1.5 pl-3 text-sm"
          >
            Your password was changed.
            <button
              type="button"
              onClick={() => setDismissedState(state)}
              aria-label="Dismiss"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-4" />
            </button>
          </p>
        )}
        <Button
          variant="outline"
          onClick={() => {
            setSeenState(state);
            setWantsOpen(true);
          }}
        >
          <KeyRound data-icon="inline-start" />
          Change password
        </Button>
      </div>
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
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        autoFocus
        error={state?.fieldErrors?.currentPassword}
      />
      <FormField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        revealable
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
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setWantsOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
