"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { checkPendingVerification } from "@/actions/email-verification";
import { VERIFY_EMAIL_PATH } from "@/lib/auth-routes";
import { watchVerification } from "@/lib/watch-verification";

// The emailed link opens in another tab (or on another device), and that is where
// the person signs in. Once it has been used, this swaps the waiting page for one
// saying so.
export default function VerificationWatcher() {
  const router = useRouter();

  useEffect(
    () =>
      watchVerification(
        checkPendingVerification,
        // Replaced, so Back does not return to the waiting page.
        () => router.replace(`${VERIFY_EMAIL_PATH}?status=success`),
        document,
      ),
    [router],
  );

  return null;
}
