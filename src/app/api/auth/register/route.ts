import { hash } from "bcryptjs";

import { registerSchema } from "@/lib/auth-schemas";
import { createPasswordUser, findUserByEmail } from "@/lib/db/users";
import { BCRYPT_ROUNDS } from "@/lib/password";
import type { RegisterResponse } from "@/types/auth";

const EMAIL_TAKEN = "An account with this email already exists.";

function respond(body: RegisterResponse, status: number) {
  return Response.json(body, { status });
}

function fail(error: string, status: number) {
  return respond({ success: false, error }, status);
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0].message, 400);
  }

  const { name, email, password } = parsed.data;
  try {
    if (await findUserByEmail(email)) {
      return fail(EMAIL_TAKEN, 409);
    }

    const hashedPassword = await hash(password, BCRYPT_ROUNDS);
    const user = await createPasswordUser({ name, email, hashedPassword });
    return user ? respond({ success: true, data: user }, 201) : fail(EMAIL_TAKEN, 409);
  } catch (error) {
    console.error("Registration failed:", error);
    return fail("Could not create the account. Please try again.", 500);
  }
}
