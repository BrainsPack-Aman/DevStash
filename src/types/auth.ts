export interface RegisteredUser {
  id: string;
  name: string | null;
  email: string;
}

/** Body of every POST /api/auth/register response. */
export type RegisterResponse =
  | { success: true; data: RegisteredUser }
  | { success: false; error: string };
