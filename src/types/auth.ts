export interface RegisteredUser {
  id: string;
  name: string | null;
  email: string;
}

/** Body of every POST /api/auth/register response. */
export type RegisterResponse =
  | { success: true; data: RegisteredUser & { verificationEmailSent: boolean } }
  | { success: false; error: string; rateLimited?: boolean };

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

/** The signed-in user, as shown in the UI. */
export interface SessionUser {
  name: string | null;
  email: string;
  image: string | null;
  /** Whether Pro is active; shown as a badge. */
  isPro?: boolean;
}

/** Validation messages keyed by field name. */
export type FieldErrors = Partial<Record<string, string>>;

/** Result of the email/password sign-in action. */
export interface SignInState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  // Set when too many attempts were made; the error is then shown as a toast.
  rateLimited?: boolean;
  // Set when the password was right but this email is not verified yet.
  unverifiedEmail?: string;
}

/** Result of asking for a new verification email. */
export interface ResendState {
  success: boolean;
  // Set, with the message, when too many attempts were made (shown as a toast).
  error?: string;
  rateLimited?: boolean;
  fieldErrors?: FieldErrors;
}

/** Result of the reset-password action (it redirects on success). */
export interface ResetPasswordState {
  success: boolean;
  error?: string;
  // Set when too many attempts were made; the error is then shown as a toast.
  rateLimited?: boolean;
  // About the chosen password as a whole, shown under the last field.
  passwordNote?: string;
  fieldErrors?: FieldErrors;
}
