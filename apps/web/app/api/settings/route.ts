import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, scopedEmployerFilter, tenantClient, withTenantContext, type Prisma } from "@vw/db";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  legalName: z.string().trim().min(2).max(160),
  companyNumber: z.string().trim().max(32).optional(),
  nation: z.enum(["england_and_wales", "scotland", "northern_ireland"]),
  licenceNumber: z.string().trim().min(4).max(40).optional(),
  licenceExpiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  cosAllocation: z.number().int().min(0).max(5000).optional(),
  authorisingOfficerName: z.string().trim().max(120).optional(),
  authorisingOfficerEmail: z.string().trim().email().max(320).optional()
});

export async function PATCH(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Check employer and sponsor licence details.", errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const db = tenantClient(auth.ctx);
  const employer = await db.employer.findFirst({
    where: scopedEmployerFilter(auth.ctx),
    select: { id: true, organisationId: true }
  });
  if (!employer) {
    return NextResponse.json({ title: "Employer not found", status: 404 }, { status: 404 });
  }

  await withTenantContext(auth.ctx, async (tx: Prisma.TransactionClient) => {
    await tx.organisation.update({
      where: { id: employer.organisationId },
      data: { name: parsed.data.legalName }
    });

    await tx.employer.update({
      where: { id: employer.id },
      data: {
        legalName: parsed.data.legalName,
        companyNumber: parsed.data.companyNumber?.trim() || null,
        nation: parsed.data.nation
      }
    });

    if (parsed.data.licenceNumber) {
      const existingLicence = await tx.sponsorLicence.findFirst({
        where: { employerId: employer.id },
        select: { id: true }
      });

      const expiry = parsed.data.licenceExpiresOn
        ? new Date(`${parsed.data.licenceExpiresOn}T00:00:00Z`)
        : new Date(Date.now() + 4 * 365 * 24 * 60 * 60 * 1000);

      let licenceId: string;
      if (existingLicence) {
        await tx.sponsorLicence.update({
          where: { id: existingLicence.id },
          data: {
            licenceNumber: parsed.data.licenceNumber,
            expiresOn: expiry,
            ...(parsed.data.cosAllocation !== undefined ? { cosAllocation: parsed.data.cosAllocation } : {})
          }
        });
        licenceId = existingLicence.id;
      } else {
        const createdLicence = await tx.sponsorLicence.create({
          data: {
            employerId: employer.id,
            licenceNumber: parsed.data.licenceNumber,
            routes: ["skilled_worker"],
            rating: "A",
            grantedOn: new Date(),
            expiresOn: expiry,
            cosAllocation: parsed.data.cosAllocation ?? 0,
            allocationYearEndsOn: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          },
          select: { id: true }
        });
        licenceId = createdLicence.id;
      }

      if (parsed.data.authorisingOfficerName && parsed.data.authorisingOfficerEmail) {
        const existingAo = await tx.keyPersonnel.findFirst({
          where: { sponsorLicenceId: licenceId, role: "authorising_officer", endedOn: null },
          select: { id: true }
        });
        if (existingAo) {
          await tx.keyPersonnel.update({
            where: { id: existingAo.id },
            data: {
              personName: parsed.data.authorisingOfficerName,
              email: parsed.data.authorisingOfficerEmail
            }
          });
        } else {
          await tx.keyPersonnel.create({
            data: {
              sponsorLicenceId: licenceId,
              role: "authorising_officer",
              personName: parsed.data.authorisingOfficerName,
              email: parsed.data.authorisingOfficerEmail,
              appointedOn: new Date()
            }
          });
        }
      }
    }
  });

  await recordAudit({
    ctx: auth.ctx,
    employerId: employer.id,
    action: "settings.updated",
    entityType: "Employer",
    entityId: employer.id,
    after: {
      legalName: parsed.data.legalName,
      nation: parsed.data.nation,
      licenceNumber: parsed.data.licenceNumber ?? null
    }
  });

  return NextResponse.json({ ok: true });
}
