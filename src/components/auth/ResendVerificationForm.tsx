"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { resendVerificationEmail } from "@/actions/email-verification";
import { AUTH_BUTTON_CLASS } from "@/components/auth/form-classes";
import FormField from "@/components/auth/FormField";
import { useRateLimitToast } from "@/components/auth/useRateLimitToast";
import { Button } from "@/components/ui/button";

interface ResendVerificationFormProps {
  // The address to send to. Without it, the button first asks for one.
  email?: string;
}

function ResendFields({ email }: ResendVerificationFormProps) {
  const [state, formAction, pending] = useActionState(resendVerificationEmail, null);
  const [typed, setTyped] = useState("");
  const [asking, setAsking] = useState(false);
  useRateLimitToast(state);

  if (!email && !asking) {
    return (
      <Button
        type="button"
        size="lg"
        variant="outline"
        onClick={() => setAsking(true)}
        className={AUTH_BUTTON_CLASS}
      >
        Resend verification email
      </Button>
    );
  }

  if (state?.success) {
    return (
      <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm short:py-1.5">
        If that account still needs verifying, a link is on its way. Nothing after a few minutes?
        Check spam, then try again.
      </p>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-(--auth-gap)">
      {email ? (
        <input type="hidden" name="email" value={email} />
      ) : (
        <FormField
          label="Email you registered with"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          error={state?.fieldErrors?.email}
        />
      )}
      <Button
        type="submit"
        size="lg"
        variant="outline"
        disabled={pending}
        className={AUTH_BUTTON_CLASS}
      >
        {pending ? "Sending…" : email ? "Resend verification email" : "Send link"}
      </Button>
    </form>
  );
}

// Keyed like SignInForm, so each new visit starts empty.
export default function ResendVerificationForm(props: ResendVerificationFormProps) {
  const { bfcacheId } = useRouter();
  return <ResendFields key={bfcacheId} {...props} />;
}
