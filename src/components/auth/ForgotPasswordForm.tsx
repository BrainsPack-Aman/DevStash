"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { sendPasswordResetLink } from "@/actions/password-reset";
import { AUTH_BUTTON_CLASS, FORM_CLASS } from "@/components/auth/form-classes";
import FormField from "@/components/auth/FormField";
import { useRateLimitToast } from "@/components/auth/useRateLimitToast";
import { Button } from "@/components/ui/button";

function ForgotPasswordFields() {
  const [state, formAction, pending] = useActionState(sendPasswordResetLink, null);
  const [email, setEmail] = useState("");
  useRateLimitToast(state);

  if (state?.success) {
    return (
      <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm short:py-1.5">
        If an account exists for that email, a link to set a password is on its way. Nothing after a
        few minutes? Check spam, then try again.
      </p>
    );
  }

  return (
    <form action={formAction} noValidate className={FORM_CLASS}>
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        autoFocus
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={state?.fieldErrors?.email}
      />
      <Button type="submit" size="lg" disabled={pending} className={AUTH_BUTTON_CLASS}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

// Keyed like SignInForm, so each new visit starts empty.
export default function ForgotPasswordForm() {
  const { bfcacheId } = useRouter();
  return <ForgotPasswordFields key={bfcacheId} />;
}
