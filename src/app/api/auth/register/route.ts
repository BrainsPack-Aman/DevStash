import { compare, hash } from "bcryptjs";

import { registerSchema } from "@/lib/auth-schemas";
import { createPasswordUser, findUserByEmail } from "@/lib/db/users";
import { sendVerificationEmail } from "@/lib/email-verification";
import { BCRYPT_ROUNDS } from "@/lib/password";
import { setPendingEmail } from "@/lib/pending-verification";
import type { RegisteredUser, RegisterResponse } from "@/types/auth";

const EMAIL_TAKEN = "An account with this email already exists.";
const EMAIL_UNVERIFIED =
  "This email is registered but not verified. Use the password you first chose to get a new link.";

function respond(body: RegisterResponse, status: number) {
  return Response.json(body, { status });
}

function fail(error: string, status: number) {
  return respond({ success: false, error }, status);
}

// The account already exists by now, so a failed email is reported, not thrown.
async function trySendVerificationEmail(email: string): Promise<boolean> {
  try {
    await sendVerificationEmail(email);
    return true;
  } catch (error) {
    console.error("Sending the verification email failed:", error);
    return false;
  }
}

type ExistingUser = NonNullable<Awaited<ReturnType<typeof findUserByEmail>>>;

/**
 * Someone registering again before verifying, with the same password, gets a new
 * link. Nothing on the account changes, and any other password is turned away.
 */
async function registerAgain(user: ExistingUser, password: string) {
  if (!user.hashedPassword || user.emailVerified) {
    return fail(EMAIL_TAKEN, 409);
  }
  if (!(await compare(password, user.hashedPassword))) {
    return fail(EMAIL_UNVERIFIED, 409);
  }

  const { id, name, email } = user;
  return startVerification({ id, name, email }, 200);
}

/** Emails the link, remembers who is waiting for it and answers with the user. */
async function startVerification(user: RegisteredUser, status: number) {
  const verificationEmailSent = await trySendVerificationEmail(user.email);
  await setPendingEmail(user.email.toLowerCase());
  return respond({ success: true, data: { ...user, verificationEmailSent } }, status);
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0].message, 400);
  }

  const { name, email, password } = parsed.data;
  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      return await registerAgain(existing, password);
    }

    const hashedPassword = await hash(password, BCRYPT_ROUNDS);
    const user = await createPasswordUser({ name, email, hashedPassword });
    return user ? await startVerification(user, 201) : fail(EMAIL_TAKEN, 409);
  } catch (error) {
    console.error("Registration failed:", error);
    return fail("Could not create the account. Please try again.", 500);
  }
}
