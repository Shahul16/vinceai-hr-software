import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authenticator } from "otplib";
import type Stripe from "stripe";
import {
  DbAttemptStore,
  authenticate,
  createSession,
  encryptMfaSecret,
  generateMfaSecret,
  generateRecoveryCodes,
  hashPassword,
  hashRecoveryCode,
  resolveSession,
  revokeAllSessionsForUser
} from "@vw/auth";
import {
  InvalidTenantContextError,
  NotFoundError,
  TenantContextConflictError,
  assertEmployeeInScope,
  prisma,
  recordAudit,
  scopedEmployerFilter,
  tenantClient,
  withAuthContext,
  withCronContext,
  withTenantContext,
  type TenantContext
} from "@vw/db";
import { runDailyComplianceCron } from "@/lib/compliance-cron-service";
import {
  getSignedDownloadForDocument,
  listEmployeeDocuments,
  purgeExpiredDocument,
  RetentionActiveError,
  uploadEmployeeDocument
} from "@/lib/documents-service";
import { resetPassword } from "@/lib/password-reset";
import { listTimesheets } from "@/lib/queries";
import type { R2StorageAdapter } from "@/lib/r2-storage";
import { processResendWebhookEvent } from "@/lib/resend-webhook-service";
import { recordRightToWorkCheck } from "@/lib/right-to-work-service";
import { getTenantContext } from "@/lib/session";
import { processStripeBillingEvent } from "@/lib/stripe-webhook-service";

const TEST_DB_URL = process.env["TEST_DATABASE_URL"];

describe.runIf(Boolean(TEST_DB_URL))("PostgreSQL security, RLS, MFA, R2, billing & cron integration", () => {
  const prevDbUrl = process.env["DATABASE_URL"];
  const prevMfaKey = process.env["MFA_ENCRYPTION_KEY"];

  const uploadedObjects = new Map<string, { body: Uint8Array; contentType: string }>();
  const mockR2: R2StorageAdapter = {
    async putObject({ key, body, contentType }) {
      uploadedObjects.set(key, { body, contentType });
    },
    async getSignedDownloadUrl({ key }) {
      return `https://signed.r2.example.invalid/${encodeURIComponent(key)}?X-Amz-Expires=120`;
    },
    async deleteObject(key) {
      uploadedObjects.delete(key);
    }
  };

  let orgAId = "";
  let orgBId = "";
  let empA1Id = "";
  let empA2Id = "";
  let empB1Id = "";
  let workerA1Id = "";
  let workerA2Id = "";
  let workerB1Id = "";
  let ownerAId = "";
  let ownerAEmail = "";
  const runSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  beforeAll(async () => {
    if (TEST_DB_URL) {
      process.env["DATABASE_URL"] = TEST_DB_URL;
      process.env["MFA_ENCRYPTION_KEY"] = Buffer.alloc(32, 9).toString("base64");
    }

    const suffix = Date.now().toString(36);
    ownerAEmail = `owner-${suffix}@org-a.example.test`;

    const setup = await withAuthContext(async (tx) => {
      const orgA = await tx.organisation.create({ data: { name: `Org A ${suffix}` } });
      const orgB = await tx.organisation.create({ data: { name: `Org B ${suffix}` } });

      const empA1 = await tx.employer.create({ data: { organisationId: orgA.id, legalName: "Employer A1 Ltd" } });
      const empA2 = await tx.employer.create({ data: { organisationId: orgA.id, legalName: "Employer A2 Ltd" } });
      const empB1 = await tx.employer.create({ data: { organisationId: orgB.id, legalName: "Employer B1 Ltd" } });

      const pwHash = await hashPassword("correct horse battery staple");
      const ownerA = await tx.user.create({
        data: { name: "Alice Owner", email: ownerAEmail, passwordHash: pwHash, mfaEnabled: false }
      });
      await tx.membership.create({
        data: { userId: ownerA.id, organisationId: orgA.id, employerId: null, role: "owner" }
      });

      const restrictedUser = await tx.user.create({
        data: { name: "Bob Employer A1", email: `bob-${suffix}@org-a.example.test`, passwordHash: pwHash, mfaEnabled: true }
      });
      await tx.membership.create({
        data: { userId: restrictedUser.id, organisationId: orgA.id, employerId: empA1.id, role: "admin" }
      });

      const workerA1 = await tx.employee.create({
        data: {
          employerId: empA1.id,
          payrollId: `P-A1-${suffix}`,
          forename: "Zoe",
          surname: "Alpha",
          dateOfBirth: new Date("1990-01-01T00:00:00Z"),
          employmentStartDate: new Date("2025-01-01T00:00:00Z"),
          continuousServiceDate: new Date("2025-01-01T00:00:00Z"),
          jobTitle: "Engineer",
          contractedHoursPerWeek: 37.5,
          annualSalaryPence: 4200000,
          workLocation: "London"
        }
      });

      const workerA2 = await tx.employee.create({
        data: {
          employerId: empA2.id,
          payrollId: `P-A2-${suffix}`,
          forename: "Liam",
          surname: "Beta",
          dateOfBirth: new Date("1991-02-02T00:00:00Z"),
          employmentStartDate: new Date("2025-01-01T00:00:00Z"),
          continuousServiceDate: new Date("2025-01-01T00:00:00Z"),
          jobTitle: "Analyst",
          contractedHoursPerWeek: 37.5,
          annualSalaryPence: 4000000,
          workLocation: "Manchester"
        }
      });

      const workerB1 = await tx.employee.create({
        data: {
          employerId: empB1.id,
          payrollId: `P-B1-${suffix}`,
          forename: "Nora",
          surname: "Gamma",
          dateOfBirth: new Date("1992-03-03T00:00:00Z"),
          employmentStartDate: new Date("2025-01-01T00:00:00Z"),
          continuousServiceDate: new Date("2025-01-01T00:00:00Z"),
          jobTitle: "Manager",
          contractedHoursPerWeek: 37.5,
          annualSalaryPence: 5000000,
          workLocation: "Edinburgh"
        }
      });

      return { orgA, orgB, empA1, empA2, empB1, ownerA, workerA1, workerA2, workerB1 };
    });

    orgAId = setup.orgA.id;
    orgBId = setup.orgB.id;
    empA1Id = setup.empA1.id;
    empA2Id = setup.empA2.id;
    empB1Id = setup.empB1.id;
    ownerAId = setup.ownerA.id;
    workerA1Id = setup.workerA1.id;
    workerA2Id = setup.workerA2.id;
    workerB1Id = setup.workerB1.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
    if (prevDbUrl === undefined) delete process.env["DATABASE_URL"];
    else process.env["DATABASE_URL"] = prevDbUrl;
    if (prevMfaKey === undefined) delete process.env["MFA_ENCRYPTION_KEY"];
    else process.env["MFA_ENCRYPTION_KEY"] = prevMfaKey;
  });

  it("resolves owner MFA enrolment deadlock end-to-end and supports recovery login", async () => {
    const store = new DbAttemptStore();
    const initialLogin = await authenticate({
      email: ownerAEmail,
      password: "correct horse battery staple",
      ipAddress: "198.51.100.10",
      store
    });
    expect(initialLogin).toEqual({
      ok: true,
      userId: ownerAId,
      mfaSatisfied: false,
      mfaEnrolmentRequired: true
    });

    const pendingSession = await createSession({
      userId: ownerAId,
      organisationId: orgAId,
      mfaSatisfied: false,
      ttlMs: 15 * 60 * 1000
    });
    const resolvedPending = await resolveSession(pendingSession.token);
    expect(resolvedPending?.mfaSatisfied).toBe(false);

    // Owner completes MFA enrolment and revokes pre-enrolment session
    const secret = generateMfaSecret();
    const recoveryCodes = generateRecoveryCodes(5);
    await withAuthContext(async (tx) => {
      await tx.user.update({
        where: { id: ownerAId },
        data: {
          mfaSecret: encryptMfaSecret(secret),
          mfaEnabled: true,
          mfaEnrolledAt: new Date()
        }
      });
      await tx.recoveryCode.createMany({
        data: recoveryCodes.map((code) => ({ userId: ownerAId, codeHash: hashRecoveryCode(code) }))
      });
    });
    await revokeAllSessionsForUser(ownerAId);
    expect(await resolveSession(pendingSession.token)).toBeNull();

    // Subsequent password-only login now requires MFA
    const blockedWithoutCode = await authenticate({
      email: ownerAEmail,
      password: "correct horse battery staple",
      ipAddress: "198.51.100.10",
      store
    });
    expect(blockedWithoutCode).toEqual({ ok: false, reason: "mfa_required" });

    // Valid TOTP succeeds
    const validTotp = await authenticate({
      email: ownerAEmail,
      password: "correct horse battery staple",
      totpCode: authenticator.generate(secret),
      ipAddress: "198.51.100.10",
      store
    });
    expect(validTotp).toEqual({
      ok: true,
      userId: ownerAId,
      mfaSatisfied: true,
      mfaEnrolmentRequired: false
    });

    // Single-use recovery code works once, then rejects reuse
    const singleCode = recoveryCodes[0]!;
    const firstRecovery = await authenticate({
      email: ownerAEmail,
      password: "correct horse battery staple",
      recoveryCode: singleCode,
      ipAddress: "198.51.100.10",
      store
    });
    expect(firstRecovery.ok).toBe(true);

    const reusedRecovery = await authenticate({
      email: ownerAEmail,
      password: "correct horse battery staple",
      recoveryCode: singleCode,
      ipAddress: "198.51.100.10",
      store
    });
    expect(reusedRecovery).toEqual({ ok: false, reason: "mfa_invalid" });
  });

  it("enforces cross-organisation and cross-employer isolation across app queries and vw_app RLS", async () => {
    const ctxA1: TenantContext = {
      userId: ownerAId,
      organisationId: orgAId,
      employerIds: [empA1Id],
      role: "admin"
    };
    const ctxA2: TenantContext = {
      userId: ownerAId,
      organisationId: orgAId,
      employerIds: [empA2Id],
      role: "admin"
    };
    const ctxB: TenantContext = {
      userId: ownerAId,
      organisationId: orgBId,
      employerIds: [],
      role: "owner"
    };

    await recordAudit({
      ctx: ctxA1,
      employerId: empA1Id,
      action: "timesheet.logged",
      entityType: "Timesheet",
      entityId: `ts_a1_${runSuffix}`,
      after: { employeeId: workerA1Id, employeeName: "Zoe Alpha", project: "A1 Project", date: "2026-12-01", hours: 7.5, status: "logged" }
    });
    await recordAudit({
      ctx: ctxA2,
      employerId: empA2Id,
      action: "timesheet.logged",
      entityType: "Timesheet",
      entityId: `ts_a2_${runSuffix}`,
      after: { employeeId: workerA2Id, employeeName: "Liam Beta", project: "A2 Project", date: "2026-12-01", hours: 8, status: "logged" }
    });

    // Employer A1 sees ONLY A1's timesheets — never Employer A2's
    const a1Sheets = await listTimesheets(ctxA1);
    expect(a1Sheets.map((s) => s.id)).toContain(`ts_a1_${runSuffix}`);
    expect(a1Sheets.map((s) => s.id)).not.toContain(`ts_a2_${runSuffix}`);

    // Cross-org and cross-employer scope assertions return NotFoundError (404 semantic)
    await expect(assertEmployeeInScope(ctxA1, workerA2Id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assertEmployeeInScope(ctxA1, workerB1Id)).rejects.toBeInstanceOf(NotFoundError);

    // Real Postgres RLS check under non-superuser `vw_app` role
    const rowsUnderRls = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE vw_app`;
      await tx.$executeRaw`
        SELECT
          set_config('app.organisation_id', ${orgAId}, true),
          set_config('app.employer_ids', ${empA1Id}, true),
          set_config('app.user_id', ${ownerAId}, true)
      `;
      return tx.employee.findMany({ select: { id: true, employerId: true } });
    });
    expect(rowsUnderRls).toEqual([{ id: workerA1Id, employerId: empA1Id }]);

    // Pool leakage check: a fresh transaction without context under vw_app returns 0 rows
    const afterPoolReuse = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE vw_app`;
      return tx.employee.findMany({ select: { id: true } });
    });
    expect(afterPoolReuse).toEqual([]);

    // tenantClient + scopedEmployerFilter enforces isolation at application layer
    const orgBEmployees = await tenantClient(ctxB).employee.findMany({
      where: { employer: scopedEmployerFilter(ctxB) },
      select: { id: true }
    });
    expect(orgBEmployees.map((e) => e.id)).toEqual([workerB1Id]);

    // And under `vw_app` non-superuser role, even an UNFILTERED query is isolated by Postgres RLS
    const orgBUnderRls = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE vw_app`;
      await tx.$executeRaw`
        SELECT
          set_config('app.organisation_id', ${orgBId}, true),
          set_config('app.employer_ids', '', true),
          set_config('app.user_id', ${ownerAId}, true)
      `;
      return tx.employee.findMany({ select: { id: true } });
    });
    expect(orgBUnderRls.map((e) => e.id)).toEqual([workerB1Id]);
  });

  it("enforces append-only audit & evidence triggers and controlled R2 document workflows", async () => {
    const ctxA1: TenantContext = {
      userId: ownerAId,
      organisationId: orgAId,
      employerIds: [empA1Id],
      role: "owner"
    };
    const ctxB: TenantContext = {
      userId: ownerAId,
      organisationId: orgBId,
      employerIds: [],
      role: "owner"
    };

    const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const doc = await uploadEmployeeDocument({
      ctx: ctxA1,
      employeeId: workerA1Id,
      category: "right_to_work",
      fileName: "passport.pdf",
      mimeType: "application/pdf",
      bytes: validPdf,
      storage: mockR2
    });
    expect(uploadedObjects.has(doc.r2Key)).toBe(true);

    // Cross-org document listing & download fail with NotFoundError
    expect((await listEmployeeDocuments(ctxB)).map((d) => d.id)).not.toContain(doc.id);
    await expect(getSignedDownloadForDocument({ ctx: ctxB, documentId: doc.id, storage: mockR2 })).rejects.toBeInstanceOf(NotFoundError);

    // Owner in scope gets signed download
    const signed = await getSignedDownloadForDocument({ ctx: ctxA1, documentId: doc.id, storage: mockR2 });
    expect(signed.url).toContain("X-Amz-Expires=120");

    // Cross-tenant evidenceKey cannot be attached to Org B RTW check
    await expect(
      recordRightToWorkCheck({
        ctx: ctxB,
        employeeId: workerB1Id,
        input: {
          method: "manual_document",
          performedOn: "2026-12-01" as never,
          outcome: "confirmed",
          listType: "A",
          statusExpiresOn: null,
          shareCodeLast4: null,
          evidenceKeys: [doc.r2Key]
        }
      })
    ).rejects.toThrow();

    // Direct deletion of evidence before retention expiry fails
    await expect(purgeExpiredDocument({ ctx: ctxA1, documentId: doc.id, storage: mockR2 })).rejects.toBeInstanceOf(RetentionActiveError);
    await expect(prisma.$executeRaw`DELETE FROM "DocumentObject" WHERE id = ${doc.id}`).rejects.toThrow();

    // Restricted role `vw_app` cannot alter retainUntil, self-authorise deletion, or disable RLS
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE vw_app`;
        await tx.$executeRaw`SELECT set_config('app.organisation_id', ${orgAId}, true)`;
        await tx.$executeRaw`UPDATE "DocumentObject" SET "retainUntil" = '2020-01-01'::date WHERE id = ${doc.id}`;
      })
    ).rejects.toThrow();

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE vw_app`;
        await tx.$executeRaw`
          SELECT
            set_config('app.organisation_id', ${orgAId}, true),
            set_config('app.retention_purge', 'authorized', true)
        `;
        await tx.$executeRaw`DELETE FROM "DocumentObject" WHERE id = ${doc.id}`;
      })
    ).rejects.toThrow();

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE vw_app`;
        await tx.$executeRaw`
          SELECT
            set_config('app.organisation_id', ${orgAId}, true),
            set_config('app.retention_purge', 'authorized', true)
        `;
        await tx.$executeRaw`UPDATE "DocumentObject" SET "deletedAt" = now() WHERE id = ${doc.id}`;
      })
    ).rejects.toThrow();

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE vw_app`;
        await tx.$executeRaw`SET LOCAL row_security = off`;
        return tx.employee.findMany({ select: { id: true } });
      })
    ).rejects.toThrow();

    // AuditEvent is insert-only even for superuser trigger
    const auditRow = await prisma.auditEvent.findFirstOrThrow({ where: { organisationId: orgAId }, select: { id: true } });
    await expect(prisma.$executeRaw`DELETE FROM "AuditEvent" WHERE id = ${auditRow.id}`).rejects.toThrow();
    await expect(prisma.$executeRaw`UPDATE "AuditEvent" SET action = 'tampered' WHERE id = ${auditRow.id}`).rejects.toThrow();
  });

  it("persists rate-limit buckets, password resets, Stripe metered items, Resend webhooks, and cron idempotency", async () => {
    // 1. Durable rate limiting across separate store instances
    const store1 = new DbAttemptStore();
    const store2 = new DbAttemptStore();
    await store1.set("persist:key", { count: 4, firstAt: Date.now(), lockedUntil: Date.now() + 60_000 }, 60_000);
    const readBack = await store2.get("persist:key");
    expect(readBack?.count).toBe(4);
    await store2.delete("persist:key");

    // 2. Password reset token single-use + session revocation
    const activeSess = await createSession({ userId: ownerAId, organisationId: orgAId, mfaSatisfied: true });
    const rawToken = `reset-test-token-${runSuffix}`;
    const { createHash } = await import("node:crypto");
    await withAuthContext((tx) =>
      tx.passwordResetToken.create({
        data: {
          userId: ownerAId,
          tokenHash: createHash("sha256").update(rawToken).digest("hex"),
          expiresAt: new Date(Date.now() + 3600_000)
        }
      })
    );
    expect(await resetPassword(rawToken, "another very strong passphrase")).toBe("updated");
    expect(await resetPassword(rawToken, "another very strong passphrase")).toBe("invalid");
    expect(await resolveSession(activeSess.token)).toBeNull();

    // 3. Stripe webhook persists stripeMeteredItemId & is idempotent
    const subId = `sub_live_${runSuffix}`;
    const checkoutEvent = {
      id: `evt_checkout_${runSuffix}`,
      type: "checkout.session.completed",
      data: {
        object: {
          id: `cs_${runSuffix}`,
          customer: `cus_live_${runSuffix}`,
          subscription: subId,
          payment_status: "paid",
          metadata: { organisationId: orgAId, planKey: "sponsor_scale" }
        }
      }
    } as unknown as Stripe.Event;

    const firstWebhook = await processStripeBillingEvent(checkoutEvent, {
      retrieveSubscription: async () =>
        ({
          id: subId,
          status: "active",
          current_period_start: 1796000000,
          current_period_end: 1798600000,
          items: {
            data: [
              { id: "si_base_1", price: { id: "price_base", recurring: { usage_type: "licensed" } } },
              { id: "si_metered_scale_99", price: { id: "price_metered", recurring: { usage_type: "metered" } } }
            ]
          }
        }) as unknown as Stripe.Subscription
    });
    expect(firstWebhook).toEqual({ received: true });

    const dupWebhook = await processStripeBillingEvent(checkoutEvent);
    expect(dupWebhook).toEqual({ received: true, duplicate: true });

    const subRow = await prisma.subscription.findUniqueOrThrow({ where: { stripeSubscriptionId: subId } });
    expect(subRow.stripeMeteredItemId).toBe("si_metered_scale_99");

    // 4. Resend webhook idempotency
    const svixId = `msg_${runSuffix}`;
    const ev = { type: "email.bounced", data: { email_id: "em_1", to: ["bounced@example.test"] } };
    expect(await processResendWebhookEvent({ svixId, event: ev })).toEqual({ received: true, eventType: "email.bounced" });
    expect(await processResendWebhookEvent({ svixId, event: ev })).toEqual({ received: true, duplicate: true, eventType: "email.bounced" });

    // 5. Compliance cron idempotency
    const sentDigests: string[] = [];
    const runDate = `2026-12-${String((Date.now() % 18) + 10).padStart(2, "0")}`;
    const run1 = await runDailyComplianceCron({
      todayIso: runDate,
      sendReminderFn: async ({ idempotencyKey }) => {
        sentDigests.push(idempotencyKey);
      }
    });
    const run2 = await runDailyComplianceCron({
      todayIso: runDate,
      sendReminderFn: async ({ idempotencyKey }) => {
        sentDigests.push(idempotencyKey);
      }
    });
    expect(run1.alreadyRan).toBe(false);
    expect(run2.alreadyRan).toBe(true);
    expect(sentDigests.length).toBe(run1.remindersSent);

    // 6. getTenantContext returns org context cleanly
    const resolvedCtx = await getTenantContext(ownerAId);
    expect(resolvedCtx.organisationId).toBe(orgAId);

    // 7. Adversarial tenant-context injection & privilege escalation guards
    await expect(
      withTenantContext(
        { userId: ownerAId, organisationId: orgAId, employerIds: [`${empA1Id},${empA2Id}`], role: "admin" },
        async () => "unreachable"
      )
    ).rejects.toBeInstanceOf(InvalidTenantContextError);

    await expect(
      withTenantContext(
        { userId: ownerAId, organisationId: "", employerIds: [], role: "owner" },
        async () => "unreachable"
      )
    ).rejects.toBeInstanceOf(InvalidTenantContextError);

    const ctxA: TenantContext = { userId: ownerAId, organisationId: orgAId, employerIds: [empA1Id], role: "admin" };
    const ctxOther: TenantContext = { userId: ownerAId, organisationId: orgBId, employerIds: [], role: "owner" };

    await expect(
      withTenantContext(ctxA, async () =>
        withTenantContext(ctxOther, async () => "cross-tenant-escape")
      )
    ).rejects.toBeInstanceOf(TenantContextConflictError);

    await expect(
      withTenantContext(ctxA, async () =>
        tenantClient(ctxOther).employee.findMany({ select: { id: true } })
      )
    ).rejects.toBeInstanceOf(TenantContextConflictError);

    await expect(
      withTenantContext(ctxA, async () =>
        withAuthContext(async () => "auth-escalation")
      )
    ).rejects.toBeInstanceOf(TenantContextConflictError);

    await expect(
      withTenantContext(ctxA, async () =>
        withCronContext(async () => "cron-escalation")
      )
    ).rejects.toBeInstanceOf(TenantContextConflictError);

    // Confirm tenant transaction resets privileged GUCs and vw_app cannot SET ROLE vw_retention_admin
    const gucCheck = await withTenantContext(ctxA, async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE vw_app`;
      return tx.$queryRaw<Array<{ auth: string; cron: string; billing: string; is_ret: boolean }>>`
        SELECT
          current_setting('app.auth_lookup', true) AS auth,
          current_setting('app.cron_job', true) AS cron,
          current_setting('app.billing_webhook', true) AS billing,
          pg_has_role('vw_app', 'vw_retention_admin', 'MEMBER') AS is_ret
      `;
    });
    expect(gucCheck[0]).toEqual({ auth: "false", cron: "false", billing: "false", is_ret: false });

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL SESSION AUTHORIZATION vw_app`;
        await tx.$executeRaw`SET LOCAL ROLE vw_retention_admin`;
      })
    ).rejects.toThrow();
  });
});
