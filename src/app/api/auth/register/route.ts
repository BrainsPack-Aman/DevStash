import { compare, hash } from "bcryptjs";

import { sendAccountExistsEmail } from "@/lib/account-exists-email";
import { registerSchema } from "@/lib/auth-schemas";
import { createPasswordUser, findUserByEmail } from "@/lib/db/users";
import { sendVerificationEmail } from "@/lib/email-verification";
import { BCRYPT_ROUNDS } from "@/lib/password";
import { setPendingEmail } from "@/lib/pending-verification";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import type { RegisteredUser, RegisterResponse } from "@/types/auth";

function respond(body: RegisterResponse, status: number) {
  return Response.json(body, { status });
}

function fail(error: string, status: number) {
  return respond({ success: false, error }, status);
}

// The account already exists by now, so a failed email is reported, not thrown.
async function trySend(send: () => Promise<void>, what: string): Promise<boolean> {
  try {
    await send();
    return true;
  } catch (error) {
    console.error(`Sending the ${what} email failed:`, error);
    return false;
  }
}

type ExistingUser = NonNullable<Awaited<ReturnType<typeof findUserByEmail>>>;

/**
 * The answer is the same whether or not the address was already registered, so
 * the form cannot be used to find out who has an account. Only the email differs:
 * an unverified account given its own password gets a new link, any other
 * existing account gets a notice that it already exists.
 */
async function registerAgain(
  user: ExistingUser,
  input: Omit<RegisteredUser, "id">,
  password: string,
) {
  // Spend the same time hashing as a new registration would.
  await hash(password, BCRYPT_ROUNDS);

  const sameUnverifiedAccount =
    Boolean(user.hashedPassword) &&
    !user.emailVerified &&
    (await compare(password, user.hashedPassword as string));

  if (sameUnverifiedAccount) {
    return startVerification({ id: user.id, ...input });
  }

  const sent = await trySend(() => sendAccountExistsEmail(user.email), "account notice");
  return respond({ success: true, data: { id: "", ...input, verificationEmailSent: sent } }, 201);
}

/**
 * Emails the link, remembers who is waiting for it and answers with the user. The id is left empty,
 * as for an address that already exists, so the answer never tells the two cases apart.
 */
async function startVerification(user: RegisteredUser) {
  const verificationEmailSent = await trySend(
    () => sendVerificationEmail(user.email),
    "verification",
  );
  await setPendingEmail(user.email.toLowerCase());
  return respond({ success: true, data: { ...user, id: "", verificationEmailSent } }, 201);
}

export async function POST(request: Request) {
  const limit = await checkRateLimit("register", getClientIp(request.headers));
  if (!limit.success) {
    return rateLimitResponse(limit.reset);
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0].message, 400);
  }

  const { name, email, password } = parsed.data;
  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      return await registerAgain(existing, { name, email }, password);
    }

    const hashedPassword = await hash(password, BCRYPT_ROUNDS);
    const user = await createPasswordUser({ name, email, hashedPassword });
    if (user) {
      return await startVerification(user);
    }
    // Taken between the check and the insert: answer as for any existing address.
    const winner = await findUserByEmail(email);
    return winner
      ? await registerAgain(winner, { name, email }, password)
      : fail("Could not create the account. Please try again.", 500);
  } catch (error) {
    console.error("Registration failed:", error);
    return fail("Could not create the account. Please try again.", 500);
  }
}
