"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { signInWithCredentials } from "@/actions/auth";
import { AUTH_BUTTON_CLASS, FORM_CLASS } from "@/components/auth/form-classes";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import { useRateLimitToast } from "@/components/auth/useRateLimitToast";
import { Button } from "@/components/ui/button";
import { FORGOT_PASSWORD_PATH } from "@/lib/auth-routes";

interface SignInFormProps {
  callbackUrl?: string;
  // An error carried in the URL, shown until the form is submitted.
  initialError: string | null;
}

function SignInFields({ callbackUrl, initialError }: SignInFormProps) {
  const [state, formAction, pending] = useActionState(signInWithCredentials, null);
  // Controlled, so a failed attempt keeps the email. The password clears.
  const [email, setEmail] = useState("");
  const error = state ? (state.rateLimited ? undefined : state.error) : initialError;
  useRateLimitToast(state);

  return (
    <div className="space-y-(--auth-gap)">
      <form action={formAction} noValidate className={FORM_CLASS}>
        {error && <FormAlert>{error}</FormAlert>}
        <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={state?.fieldErrors?.email}
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={state?.fieldErrors?.password}
        />
        <Link
          href={FORGOT_PASSWORD_PATH}
          className="block text-right text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Forgot password?
        </Link>
        <Button type="submit" size="lg" disabled={pending} className={AUTH_BUTTON_CLASS}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      {/* A form of its own, below, so Enter in a field still signs in. */}
      {state?.unverifiedEmail && (
        <ResendVerificationForm key={state.unverifiedEmail} email={state.unverifiedEmail} />
      )}
    </div>
  );
}

// Next.js keeps pages in memory after leaving them. The key starts the form
// empty on each new visit, so an old email or error does not come back.
export default function SignInForm(props: SignInFormProps) {
  const { bfcacheId } = useRouter();
  return <SignInFields key={bfcacheId} {...props} />;
}
