"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AUTH_BUTTON_CLASS, FORM_CLASS } from "@/components/auth/form-classes";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { RATE_LIMIT_TOAST_ID } from "@/components/auth/useRateLimitToast";
import { Button } from "@/components/ui/button";
import { VERIFY_EMAIL_PATH } from "@/lib/auth-routes";
import { registerSchema } from "@/lib/auth-schemas";
import { getFieldErrors } from "@/lib/form-errors";
import { registerAccount } from "@/lib/register-account";
import type { FieldErrors, RegisterInput } from "@/types/auth";

const EMPTY_VALUES: RegisterInput = { name: "", email: "", password: "", confirmPassword: "" };

const FIELDS = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    revealable: true,
  },
  {
    name: "confirmPassword",
    label: "Confirm password",
    type: "password",
    autoComplete: "new-password",
  },
] as const;

function useRegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function setValue(name: keyof RegisterInput, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse(values);
    setFieldErrors(parsed.success ? {} : getFieldErrors(parsed.error));
    if (!parsed.success) {
      return;
    }

    setPending(true);
    const result = await registerAccount(values);
    setPending(false);
    if (!result.success) {
      if (result.rateLimited) {
        toast.error(result.error, { id: RATE_LIMIT_TOAST_ID });
      } else {
        setError(result.error);
      }
      return;
    }
    // The page is kept in memory after navigating away, so clear the passwords.
    setValues(EMPTY_VALUES);
    const status = result.data.verificationEmailSent ? "sent" : "send-failed";
    router.push(`${VERIFY_EMAIL_PATH}?status=${status}`);
  }

  return { values, setValue, fieldErrors, error, pending, submit };
}

export default function RegisterForm() {
  const { values, setValue, fieldErrors, error, pending, submit } = useRegisterForm();

  return (
    // "post" keeps the password out of the URL if submitted before the page runs.
    <form method="post" onSubmit={submit} noValidate className={FORM_CLASS}>
      {error && <FormAlert>{error}</FormAlert>}
      {FIELDS.map((field) => (
        <FormField
          key={field.name}
          {...field}
          value={values[field.name]}
          onChange={(event) => setValue(field.name, event.target.value)}
          error={fieldErrors[field.name]}
        />
      ))}
      <Button type="submit" size="lg" disabled={pending} className={AUTH_BUTTON_CLASS}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
