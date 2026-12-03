import { truncates } from "bcryptjs";
import { z } from "zod";

import { MIN_PASSWORD_LENGTH } from "@/lib/password";

// Emails are compared and stored in lowercase.
const email = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }).max(254, "Email is too long."));

export const signInSchema = z.object({
  email,
  password: z.string({ error: "Password is required." }).min(1, "Password is required."),
});

export const resendVerificationSchema = z.object({ email });

export const forgotPasswordSchema = z.object({ email });

const newPassword = z
  .string({ error: "Password is required." })
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  // bcrypt ignores everything after 72 bytes.
  .refine((value) => !truncates(value), "Password must be 72 bytes or fewer.");

export const resetPasswordSchema = z
  .object({
    token: z.string({ error: "This reset link is not valid." }).min(1, "This reset link is not valid."),
    password: newPassword,
    confirmPassword: z.string({ error: "Confirm your password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Current password is required." })
      .min(1, "Current password is required."),
    password: newPassword,
    confirmPassword: z.string({ error: "Confirm your password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const setPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string({ error: "Confirm your password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const deleteAccountCodeSchema = z.object({
  code: z.string({ error: "Enter the 6-digit code." }).regex(/^\d{6}$/, "Enter the 6-digit code."),
});

export const registerSchema = z
  .object(
    {
      name: z
        .string({ error: "Name is required." })
        .trim()
        .min(1, "Name is required.")
        .max(100, "Name must be 100 characters or fewer."),
      email,
      password: newPassword,
      confirmPassword: z.string({ error: "Confirm your password." }),
    },
    { error: "Send a JSON object with name, email, password and confirmPassword." },
  )
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });
