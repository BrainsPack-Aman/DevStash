import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

/** The signed-in user's id, for pages that read their data; signed-out visitors go to sign-in. */
export async function requireUserId(): Promise<string> {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect(SIGN_IN_PATH);
  return userId;
}
