"use client";

import { useFormStatus } from "react-dom";

import { signInWithGitHub } from "@/actions/auth";
import { AUTH_BUTTON_CLASS } from "@/components/auth/form-classes";
import GitHubIcon from "@/components/auth/GitHubIcon";
import { Button } from "@/components/ui/button";

function GitHubButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="outline"
      size="lg"
      disabled={pending}
      className={AUTH_BUTTON_CLASS}
    >
      <GitHubIcon />
      Sign in with GitHub
    </Button>
  );
}

export default function GitHubSignIn({ callbackUrl }: { callbackUrl?: string }) {
  return (
    <form action={signInWithGitHub}>
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <GitHubButton />
    </form>
  );
}
