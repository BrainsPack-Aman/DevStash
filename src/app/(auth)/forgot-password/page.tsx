import type { Metadata } from "next";

import AuthCard from "@/components/auth/AuthCard";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

export const metadata: Metadata = {
  title: "Forgot password | DevStash",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password?"
      description="Enter your email and we will send you a link. Signed up with GitHub? The link lets you add a password too."
      switchPrompt="Remembered it?"
      switchHref={SIGN_IN_PATH}
      switchLabel="Sign in"
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
