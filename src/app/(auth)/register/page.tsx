import type { Metadata } from "next";

import AuthCard from "@/components/auth/AuthCard";
import RegisterForm from "@/components/auth/RegisterForm";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

export const metadata: Metadata = {
  title: "Create an account | DevStash",
};

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create an account"
      description="Start your stash with an email and password."
      switchPrompt="Already have an account?"
      switchHref={SIGN_IN_PATH}
      switchLabel="Sign in"
    >
      <RegisterForm />
    </AuthCard>
  );
}
