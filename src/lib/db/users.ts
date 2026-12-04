import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { RegisteredUser } from "@/types/auth";

/**
 * Finds a user by email, ignoring case, because accounts created through GitHub
 * keep the capitals GitHub sends. `email` must already be lowercase.
 */
export async function findUserByEmail(email: string) {
  // The insensitive filter is a SQL pattern match, where "_" and "%" are
  // wildcards, so the results are checked again here.
  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      hashedPassword: true,
      emailVerified: true,
    },
  });
  return matches.find((user) => user.email.toLowerCase() === email) ?? null;
}

/** Sets the user's picture unless they already have one. */
export async function setUserImageIfMissing(userId: string, image: string): Promise<void> {
  await prisma.user.updateMany({ where: { id: userId, image: null }, data: { image } });
}

/** Marks the account verified, keeping the date of an earlier verification. */
export async function markEmailVerified(email: string): Promise<void> {
  await prisma.user.updateMany({
    where: { email, emailVerified: null },
    data: { emailVerified: new Date() },
  });
}

/**
 * Sets the account's password. Whoever received the reset link controls the
 * address, so it also counts as verified (an earlier verification date is kept).
 */
export async function setUserPassword(userId: string, hashedPassword: string): Promise<void> {
  await prisma.$transaction([
    // The new session version signs out every session issued before the change.
    prisma.user.update({ where: { id: userId }, data: { hashedPassword, sessionVersion: { increment: 1 } } }),
    prisma.user.updateMany({
      where: { id: userId, emailVerified: null },
      data: { emailVerified: new Date() },
    }),
  ]);
}

/**
 * Sets the password only if the account has none yet, in one statement, so a
 * stale form can never replace an existing password. Returns false when the
 * account already had one (or is gone). A first password also marks the email
 * verified, so the account can sign in with it.
 */
export async function setUserPasswordIfNone(userId: string, hashedPassword: string): Promise<boolean> {
  const { count } = await prisma.user.updateMany({
    where: { id: userId, hashedPassword: null },
    data: { hashedPassword },
  });
  if (count === 0) {
    return false;
  }
  await prisma.user.updateMany({
    where: { id: userId, emailVerified: null },
    data: { emailVerified: new Date() },
  });
  return true;
}

/** The stored password hash, or null for an unknown user or one without a password. */
export async function findUserPasswordHash(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { hashedPassword: true },
  });
  return user?.hashedPassword ?? null;
}

/** The user's session version, or null when the user no longer exists. */
export async function findSessionVersion(userId: string): Promise<number | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  return user?.sessionVersion ?? null;
}

/** Deletes the user. Related rows are removed by the schema's cascade rules. */
export async function deleteUserById(userId: string): Promise<void> {
  await prisma.user.deleteMany({ where: { id: userId } });
}

/** Creates an email/password user, or returns null when the email is taken. */
export async function createPasswordUser(data: {
  name: string;
  email: string;
  hashedPassword: string;
}): Promise<RegisteredUser | null> {
  try {
    return await prisma.user.create({ data, select: { id: true, name: true, email: true } });
  } catch (error) {
    // Another request registered the same email first (unique constraint).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return null;
    }
    throw error;
  }
}
