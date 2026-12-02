import type { Metadata } from "next";
import { Suspense } from "react";

import AuthCard from "@/components/auth/AuthCard";
import GitHubSignIn from "@/components/auth/GitHubSignIn";
import SignInForm from "@/components/auth/SignInForm";
import { getSignInErrorMessage } from "@/lib/auth-errors";
import { REGISTER_PATH } from "@/lib/auth-routes";

export const metadata: Metadata = {
  title: "Sign in | DevStash",
};

const asString = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined;

async function SignInOptions({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  const callbackUrl = asString(params.callbackUrl);
  const error = getSignInErrorMessage(asString(params.error));

  return (
    <div className="space-y-(--auth-gap)">
      {params.verified && !error && (
        <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm short:py-1.5">
          Email verified. Sign in to continue.
        </p>
      )}
      {params.reset && !error && (
        <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm short:py-1.5">
          Password updated. Sign in with your new password.
        </p>
      )}
      <GitHubSignIn callbackUrl={callbackUrl} />
      <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground shortest:hidden">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <SignInForm callbackUrl={callbackUrl} initialError={error} />
    </div>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthCard
      title="Sign in"
      description="Welcome back to your stash."
      switchPrompt="New to DevStash?"
      switchHref={REGISTER_PATH}
      switchLabel="Create an account"
    >
      {/* The query string is only known per request. */}
      <Suspense fallback={<div className="h-72 shortest:h-56" />}>
        <SignInOptions searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
