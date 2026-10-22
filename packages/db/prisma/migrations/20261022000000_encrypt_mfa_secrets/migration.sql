-- MFA secrets written before encrypted storage was introduced cannot safely be
-- recovered without exposing them. Force those users to enrol again instead.
UPDATE "User"
SET "mfaSecret" = NULL,
    "mfaEnabled" = FALSE,
    "mfaEnrolledAt" = NULL
WHERE "mfaSecret" IS NOT NULL
  AND "mfaSecret" NOT LIKE 'v1.%';
