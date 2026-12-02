"use client";

import { useEffect, useState, useTransition } from "react";
import { HeartCrack } from "lucide-react";

import { deleteAccount, sendDeleteAccountCode } from "@/actions/profile";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RESEND_COOLDOWN_SECONDS } from "@/lib/verification-token";

interface DeleteAccountDialogProps {
  firstName: string;
  email: string;
}

type Step = "goodbye" | "verify";

// Two steps: a goodbye message, then the code emailed to the account. The
// dialog has one message slot, so an error replaces the step's own message.
export default function DeleteAccountDialog({ firstName, email }: DeleteAccountDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("goodbye");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [pending, startTransition] = useTransition();

  // Counts the wait before another code can be requested.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  function sendCode() {
    setError(null);
    startTransition(async () => {
      const result = await sendDeleteAccountCode();
      if (!result.success) {
        setError(result.error ?? "Something went wrong. Please try again.");
        return;
      }
      setCode("");
      setStep("verify");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    });
  }

  function confirmDelete(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      // On success the action signs the user out and redirects.
      const result = await deleteAccount(code);
      if (result && !result.success) {
        setCode("");
        setError(result.error ?? "Something went wrong. Please try again.");
      }
    });
  }

  function reset() {
    setStep("goodbye");
    setCode("");
    setError(null);
  }

  const message =
    error ??
    (step === "goodbye"
      ? "Your snippets, prompts and collections will be gone for good. Still sure?"
      : `We sent a 6-digit code to ${email}.`);

  const description = (
    <AlertDialogDescription role={error ? "alert" : undefined} className={error ? "text-destructive" : undefined}>
      {message}
    </AlertDialogDescription>
  );

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // Keep the dialog up while a request is running.
        if (pending) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <AlertDialogTrigger render={<Button variant="destructive" />}>Delete account</AlertDialogTrigger>
      <AlertDialogContent>
        {step === "goodbye" ? (
          <>
            <AlertDialogHeader className="items-center text-center">
              <HeartCrack className="size-10 text-destructive" aria-hidden />
              <AlertDialogTitle>We&apos;ll miss you, {firstName}</AlertDialogTitle>
              {description}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogClose render={<Button variant="outline" disabled={pending} />}>Cancel</AlertDialogClose>
              <Button variant="destructive" onClick={sendCode} disabled={pending}>
                {pending ? "Sending…" : "Email me a code"}
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <form onSubmit={confirmDelete} className="grid gap-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Check your email</AlertDialogTitle>
              {description}
            </AlertDialogHeader>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              aria-label="6-digit code"
              autoFocus
              className="h-10 text-center text-lg tracking-[0.5em]"
            />
            <button
              type="button"
              onClick={sendCode}
              disabled={pending || secondsLeft > 0}
              className="justify-self-start text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:underline disabled:pointer-events-none disabled:opacity-60"
            >
              {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : "Resend code"}
            </button>
            <AlertDialogFooter>
              <AlertDialogClose render={<Button type="button" variant="outline" disabled={pending} />}>
                Cancel
              </AlertDialogClose>
              <Button type="submit" variant="destructive" disabled={pending || code.length !== 6}>
                {pending ? "Deleting…" : "Delete my account"}
              </Button>
            </AlertDialogFooter>
          </form>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
