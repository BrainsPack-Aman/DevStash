import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { SESSION_ENDED_PATH } from "@/lib/auth-routes";

/** The signed-in user's id, for pages that read their data; signed-out visitors go to sign-in. */
export async function requireUserId(): Promise<string> {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect(SESSION_ENDED_PATH);
  return userId;
}

/** The signed-in user's session details, for pages that show their name; signed-out visitors go to sign-in. */
export async function requireUser() {
  const user = (await auth())?.user;
  if (!user?.id) redirect(SESSION_ENDED_PATH);
  return user;
}
