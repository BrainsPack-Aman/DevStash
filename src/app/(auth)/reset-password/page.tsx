import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import AuthCard from "@/components/auth/AuthCard";
import { AUTH_BUTTON_CLASS } from "@/components/auth/form-classes";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { buttonVariants } from "@/components/ui/button";
import { FORGOT_PASSWORD_PATH, SIGN_IN_PATH } from "@/lib/auth-routes";
import { checkPasswordResetToken } from "@/lib/password-reset";

export const metadata: Metadata = {
  title: "Reset password | DevStash",
  // The address holds the secret token, so it must not leak in a Referer header.
  referrer: "no-referrer",
};

async function ResetPasswordCard({
  searchParams,
}: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const status = value ? await checkPasswordResetToken(value) : "invalid";

  if (status !== "valid") {
    return (
      <AuthCard
        title={status === "expired" ? "Link expired" : "Link not valid"}
        switchPrompt="Remembered it?"
        switchHref={SIGN_IN_PATH}
        switchLabel="Sign in"
      >
        <p className="text-center text-sm text-muted-foreground">
          {status === "expired"
            ? "This reset link has expired."
            : "This reset link is not valid or was already used."}{" "}
          Request a new one to continue.
        </p>
        <Link
          href={FORGOT_PASSWORD_PATH}
          className={buttonVariants({ size: "lg", className: AUTH_BUTTON_CLASS })}
        >
          Request a new link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="Pick a password of at least 8 characters."
      switchPrompt="Remembered it?"
      switchHref={SIGN_IN_PATH}
      switchLabel="Sign in"
    >
      <ResetPasswordForm token={value} />
    </AuthCard>
  );
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    // The query string is only known per request.
    <Suspense fallback={<div className="h-72 shortest:h-56" />}>
      <ResetPasswordCard searchParams={searchParams} />
    </Suspense>
  );
}
