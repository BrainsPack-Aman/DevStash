"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import { resetPassword } from "@/actions/password-reset";
import { AUTH_BUTTON_CLASS, FORM_CLASS } from "@/components/auth/form-classes";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { useRateLimitToast } from "@/components/auth/useRateLimitToast";
import { Button } from "@/components/ui/button";

function ResetPasswordFields({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPassword, null);
  useRateLimitToast(state);

  return (
    <form action={formAction} noValidate className={FORM_CLASS}>
      {state?.error && !state.rateLimited && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="token" value={token} />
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
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        error={state?.fieldErrors?.confirmPassword}
      />
      {state?.passwordNote && (
        <p role="alert" className="text-sm text-destructive">
          {state.passwordNote}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className={AUTH_BUTTON_CLASS}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}

// Keyed like SignInForm, so each new visit starts empty.
export default function ResetPasswordForm({ token }: { token: string }) {
  const { bfcacheId } = useRouter();
  return <ResetPasswordFields key={bfcacheId} token={token} />;
}
