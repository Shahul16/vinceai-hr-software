import { NextResponse } from "next/server";
import { z } from "zod";
import { poundsToPence } from "@vw/core";
import { recordAudit, scopedEmployerFilter, tenantClient, withTenantContext, type Prisma } from "@vw/db";
import { assertIsoDate } from "@vw/workdays";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { refreshStandingObligationsForTenant } from "@/lib/obligations-service";

export const runtime = "nodejs";

const NATION_ENUM = {
  "england-and-wales": "england_and_wales",
  scotland: "scotland",
  "northern-ireland": "northern_ireland"
} as const;

const body = z.object({
  forename: z.string().trim().min(1).max(80),
  surname: z.string().trim().min(1).max(80),
  jobTitle: z.string().trim().min(1).max(120),
  workLocation: z.string().trim().min(1).max(120).default("London — Head Office"),
  nation: z.enum(["england-and-wales", "scotland", "northern-ireland"]).default("england-and-wales"),
  annualSalaryPounds: z.number().positive(),
  employmentStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sponsored: z.boolean().default(false),
  cosReference: z.string().trim().max(40).optional(),
  cosSocCode: z.string().trim().max(12).optional(),
  permissionExpiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

export async function POST(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Check required fields and try again.", errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const ctx = auth.ctx;
  const employer = await tenantClient(ctx).employer.findFirst({
    where: scopedEmployerFilter(ctx),
    select: { id: true, organisationId: true }
  });
  if (!employer) {
    return NextResponse.json(
      { title: "Employer record missing", status: 400, detail: "Configure an employer profile in Settings before adding staff." },
      { status: 400 }
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const startIso = parsed.data.employmentStartDate ?? todayIso;
  const startDate = new Date(`${startIso}T00:00:00Z`);
  const dobIso = parsed.data.dateOfBirth ?? "1992-01-01";
  const dobDate = new Date(`${dobIso}T00:00:00Z`);
  const annualSalaryPence = poundsToPence(parsed.data.annualSalaryPounds);
  const payrollId = `EMP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const created = await withTenantContext(ctx, async (tx: Prisma.TransactionClient) => {
    const employee = await tx.employee.create({
      data: {
        employerId: employer.id,
        payrollId,
        forename: parsed.data.forename,
        surname: parsed.data.surname,
        dateOfBirth: dobDate,
        nation: NATION_ENUM[parsed.data.nation],
        employmentStartDate: startDate,
        continuousServiceDate: startDate,
        status: "active",
        jobTitle: parsed.data.jobTitle,
        contractType: "permanent",
        contractedHoursPerWeek: 37.5,
        annualSalaryPence,
        workLocation: parsed.data.workLocation
      }
    });

    if (parsed.data.sponsored) {
      let licence = await tx.sponsorLicence.findFirst({
        where: { employerId: employer.id },
        select: { id: true }
      });
      if (!licence) {
        const fourYears = new Date(Date.now() + 4 * 365 * 24 * 60 * 60 * 1000);
        const oneYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
        licence = await tx.sponsorLicence.create({
          data: {
            employerId: employer.id,
            licenceNumber: "PENDING-SETUP",
            routes: ["skilled_worker"],
            rating: "A",
            grantedOn: new Date(),
            expiresOn: fourYears,
            allocationYearEndsOn: oneYear
          },
          select: { id: true }
        });
      }

      const permissionExpiry = parsed.data.permissionExpiresOn
        ? new Date(`${parsed.data.permissionExpiresOn}T00:00:00Z`)
        : new Date(Date.now() + 2 * 365 * 24 * 60 * 60 * 1000);

      await tx.sponsoredWorker.create({
        data: {
          employeeId: employee.id,
          sponsorLicenceId: licence.id,
          route: "skilled_worker",
          cosReference: parsed.data.cosReference?.trim() || `COS-${payrollId}`,
          cosJobTitle: parsed.data.jobTitle,
          cosSocCode: parsed.data.cosSocCode?.trim() || "3543",
          cosSalaryPence: annualSalaryPence,
          cosHoursPerWeek: 37.5,
          cosWorkLocation: parsed.data.workLocation,
          cosAssignedOn: startDate,
          permissionGrantedOn: startDate,
          permissionExpiresOn: permissionExpiry
        }
      });
    }

    return employee;
  });

  await refreshStandingObligationsForTenant(ctx, employer.id, assertIsoDate(todayIso));
  await recordAudit({
    ctx,
    employerId: employer.id,
    action: "employee.created",
    entityType: "Employee",
    entityId: created.id,
    after: {
      forename: created.forename,
      surname: created.surname,
      jobTitle: created.jobTitle,
      sponsored: parsed.data.sponsored,
      annualSalaryPence
    }
  });

  return NextResponse.json({ id: created.id, employee: created }, { status: 201 });
}
