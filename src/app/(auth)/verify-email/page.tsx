import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import AuthCard from "@/components/auth/AuthCard";
import { AUTH_BUTTON_CLASS } from "@/components/auth/form-classes";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import VerificationWatcher from "@/components/auth/VerificationWatcher";
import { buttonVariants } from "@/components/ui/button";
import { REGISTER_PATH, SIGN_IN_PATH } from "@/lib/auth-routes";
import { getPendingEmail } from "@/lib/pending-verification";
import { getVerifyEmailContent } from "@/lib/verify-email-content";

export const metadata: Metadata = {
  title: "Verify your email | DevStash",
};

async function VerifyEmailCard({
  searchParams,
}: Pick<PageProps<"/verify-email">, "searchParams">) {
  const { status } = await searchParams;
  const pendingEmail = await getPendingEmail();
  const { title, message, verified } = getVerifyEmailContent(status, pendingEmail !== null);

  return (
    <AuthCard
      title={title}
      switchPrompt={verified ? "Need another account?" : "Already verified?"}
      switchHref={verified ? REGISTER_PATH : SIGN_IN_PATH}
      switchLabel={verified ? "Create an account" : "Sign in"}
    >
      {/* Not the card's description, which short screens hide. */}
      <p className="text-center text-sm text-muted-foreground">
        {message}
        {!verified && pendingEmail && (
          <span className="mt-1 block break-all font-medium text-foreground">{pendingEmail}</span>
        )}
      </p>
      {verified ? (
        <Link
          href={SIGN_IN_PATH}
          className={buttonVariants({
            size: "lg",
            // Secondary when the first tab is the place to carry on.
            variant: pendingEmail ? "outline" : "default",
            className: AUTH_BUTTON_CLASS,
          })}
        >
          {pendingEmail ? "Sign in here instead" : "Sign in"}
        </Link>
      ) : (
        <>
          <ResendVerificationForm email={pendingEmail ?? undefined} />
          {pendingEmail && <VerificationWatcher />}
        </>
      )}
    </AuthCard>
  );
}

export default function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  return (
    // The query string and cookie are only known per request.
    <Suspense fallback={<div className="h-72 shortest:h-56" />}>
      <VerifyEmailCard searchParams={searchParams} />
    </Suspense>
  );
}
