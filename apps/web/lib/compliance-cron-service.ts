import { createHash, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import { withCronContext } from "@vw/db";
import { assertIsoDate } from "@vw/workdays";
import { reconcileSubscriptionBilling, reportPeriodUsage } from "./billing-service";
import { env } from "./env";
import { logEvent } from "./logger";
import { refreshStandingObligations } from "./obligations-service";

export class CronUnauthorizedError extends Error {
  constructor() {
    super("Unauthorized cron request");
    this.name = "CronUnauthorizedError";
  }
}

export class CronNotConfiguredError extends Error {
  constructor() {
    super("CRON_SECRET is not configured");
    this.name = "CronNotConfiguredError";
  }
}

export function verifyCronSecret(authHeader: string | null, expectedSecret: string | undefined): void {
  if (!expectedSecret || expectedSecret.length < 16) {
    throw new CronNotConfiguredError();
  }
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new CronUnauthorizedError();
  }
  const candidate = authHeader.slice("Bearer ".length).trim();
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expectedSecret).digest();
  if (!timingSafeEqual(a, b)) {
    throw new CronUnauthorizedError();
  }
}

export interface CronRunResult {
  ok: true;
  alreadyRan: boolean;
  periodKey: string;
  employersProcessed: number;
  obligationsCreated: number;
  remindersSent: number;
  usageReportedCount: number;
  reconciliationDiscrepancies: number;
}

export interface ComplianceCronDeps {
  todayIso?: string;
  sendReminderFn?: (args: {
    to: string;
    employerName: string;
    openCount: number;
    idempotencyKey: string;
  }) => Promise<void>;
}

async function defaultSendReminder(args: {
  to: string;
  employerName: string;
  openCount: number;
  idempotencyKey: string;
}): Promise<void> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return;
  const resend = new Resend(env.RESEND_API_KEY);
  let lastErr: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await resend.emails.send(
      {
        from: env.RESEND_FROM_EMAIL,
        to: args.to,
        subject: `VinceAI Workforce — ${args.openCount} sponsor compliance item${args.openCount === 1 ? "" : "s"} require attention`,
        text: [
          `Hello,`,
          "",
          `${args.employerName} currently has ${args.openCount} open or urgent UKVI compliance obligations due within the next 5 days.`,
          `Sign in to review deadlines and record SMS references: ${env.APP_URL}/duties`,
          "",
          "VinceAI Workforce does not submit reports to the Home Office on your behalf."
        ].join("\n")
      },
      { idempotencyKey: args.idempotencyKey }
    );
    if (!res.error) return;
    lastErr = res.error.message;
    const statusCode = "statusCode" in res.error ? Number(res.error.statusCode) : 0;
    const retryable = statusCode === 429 || statusCode >= 500 || statusCode === 0;
    if (!retryable || attempt === 2) break;
    await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
  }
  logEvent("warn", "cron.compliance.reminder_failed", { reason: lastErr ?? "unknown" });
}

export async function runDailyComplianceCron(deps?: ComplianceCronDeps): Promise<CronRunResult> {
  const periodKey = deps?.todayIso ?? new Date().toISOString().slice(0, 10);
  const todayIso = assertIsoDate(periodKey);
  const jobKey = "daily-compliance";

  const existing = await withCronContext((tx) =>
    tx.cronRun.findUnique({ where: { jobKey_periodKey: { jobKey, periodKey } } })
  );
  if (existing?.status === "completed") {
    return {
      ok: true,
      alreadyRan: true,
      periodKey,
      employersProcessed: 0,
      obligationsCreated: 0,
      remindersSent: 0,
      usageReportedCount: 0,
      reconciliationDiscrepancies: 0
    };
  }

  await withCronContext((tx) =>
    tx.cronRun.upsert({
      where: { jobKey_periodKey: { jobKey, periodKey } },
      create: { jobKey, periodKey, status: "running" },
      update: { status: "running", startedAt: new Date(), finishedAt: null }
    })
  );

  try {
    const employers = await withCronContext((tx) =>
      tx.employer.findMany({
        select: {
          id: true,
          legalName: true,
          sponsorLicences: {
            select: {
              keyPersonnel: {
                where: { role: "authorising_officer", endedOn: null },
                take: 1,
                select: { email: true }
              }
            }
          }
        }
      })
    );

    let obligationsCreated = 0;
    let remindersSent = 0;
    const sendReminder = deps?.sendReminderFn ?? defaultSendReminder;
    const horizon = new Date(`${periodKey}T00:00:00Z`);
    horizon.setUTCDate(horizon.getUTCDate() + 5);

    for (const employer of employers) {
      obligationsCreated += await refreshStandingObligations(employer.id, todayIso);

      const urgentCount = await withCronContext((tx) =>
        tx.obligation.count({
          where: {
            employerId: employer.id,
            status: { in: ["open", "in_progress"] },
            dueOn: { lte: horizon }
          }
        })
      );

      const aoEmail = employer.sponsorLicences[0]?.keyPersonnel[0]?.email;
      if (urgentCount > 0 && aoEmail) {
        await sendReminder({
          to: aoEmail,
          employerName: employer.legalName,
          openCount: urgentCount,
          idempotencyKey: `compliance-digest/${periodKey}/${employer.id}`
        });
        remindersSent++;
      }
    }

    const periodEndCutoff = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const dueSubscriptions = await withCronContext((tx) =>
      tx.subscription.findMany({
        where: {
          status: { in: ["active", "trialing"] },
          currentPeriodEnd: { lte: periodEndCutoff },
          stripeMeteredItemId: { not: null }
        },
        select: { id: true }
      })
    );

    let usageReportedCount = 0;
    for (const sub of dueSubscriptions) {
      const rec = await reportPeriodUsage(sub.id);
      if (rec?.reportedToStripeAt) usageReportedCount++;
    }

    const recon = await reconcileSubscriptionBilling();
    const discrepancies = recon.missingMeteredItemSubscriptionIds.length + recon.unreportedUsageRecordIds.length;

    const summary = {
      employersProcessed: employers.length,
      obligationsCreated,
      remindersSent,
      usageReportedCount,
      reconciliationDiscrepancies: discrepancies
    };

    await withCronContext((tx) =>
      tx.cronRun.update({
        where: { jobKey_periodKey: { jobKey, periodKey } },
        data: { status: "completed", finishedAt: new Date(), summary }
      })
    );

    logEvent("info", "cron.compliance.completed", { periodKey, ...summary });

    return {
      ok: true,
      alreadyRan: false,
      periodKey,
      ...summary
    };
  } catch (err) {
    await withCronContext((tx) =>
      tx.cronRun.update({
        where: { jobKey_periodKey: { jobKey, periodKey } },
        data: {
          status: "failed",
          finishedAt: new Date(),
          summary: { error: err instanceof Error ? err.name : "unknown" }
        }
      })
    );
    logEvent("error", "cron.compliance.failed", { periodKey, error: err });
    throw err;
  }
}
