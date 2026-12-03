import type { FieldErrors } from "@/types/auth";

export interface ProfileTypeCount {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  count: number;
}

export interface ProfileData {
  name: string | null;
  email: string;
  image: string | null;
  // ISO date the account was created
  createdAt: string;
  // false for GitHub-only accounts: they can set a password but have none to change
  hasPassword: boolean;
  totalItems: number;
  totalCollections: number;
  typeCounts: ProfileTypeCount[];
}

/** Result of the change-password action. */
export interface ChangePasswordState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
}

/** Result of the delete-account action (it redirects on success). */
export interface DeleteAccountState {
  success: boolean;
  error?: string;
}
