-- Data only. Email/password accounts created before email verification existed
-- are marked verified, so they can still sign in.
UPDATE "User"
SET "emailVerified" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
WHERE "hashedPassword" IS NOT NULL
  AND "emailVerified" IS NULL;
