import { prisma } from "@/lib/prisma";

interface NewVerificationToken {
  identifier: string;
  token: string;
  expires: Date;
}

/**
 * Stores a token in place of the identifier's older ones, unless one of those
 * expires after `newerThan` (it was made too recently). Returns whether the
 * token was stored.
 */
export async function replaceVerificationToken(
  data: NewVerificationToken,
  newerThan: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // Held until the transaction ends, so two requests for the same identifier
    // cannot both pass the check below.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${data.identifier}))`;

    const recent = await tx.verificationToken.findFirst({
      where: { identifier: data.identifier, expires: { gt: newerThan } },
      select: { token: true },
    });
    if (recent) {
      return false;
    }

    await tx.verificationToken.deleteMany({ where: { identifier: data.identifier } });
    await tx.verificationToken.create({ data });
    return true;
  });
}

export async function findVerificationToken(token: string) {
  return prisma.verificationToken.findUnique({ where: { token } });
}

/** Deletes every token stored for the identifier. */
export async function deleteVerificationTokensByIdentifier(identifier: string): Promise<void> {
  await prisma.verificationToken.deleteMany({ where: { identifier } });
}

/** Deletes the token. Returns false when it was already gone. */
export async function deleteVerificationToken(token: string): Promise<boolean> {
  const { count } = await prisma.verificationToken.deleteMany({ where: { token } });
  return count > 0;
}
