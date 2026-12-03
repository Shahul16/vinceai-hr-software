import { redirect } from "next/navigation";
import { prisma, scopedEmployerFilter } from "@vw/db";
import { currentContext, organisationOf } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";

export async function pageContext() {
  if (isDemoDeployment()) {
    return {
      ctx: {
        userId: "demo-user",
        organisationId: "demo-organisation",
        employerIds: [],
        role: "owner" as const,
        nation: "england_and_wales" as const
      },
      organisationName: "Vince AI Workforce",
      licenceNumber: undefined as string | undefined
    };
  }
  const auth = await currentContext();
  if (!auth.ok) {
    redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");
  }
  const [organisation, licence] = await Promise.all([
    organisationOf(auth.ctx),
    prisma.sponsorLicence.findFirst({
      where: { employer: scopedEmployerFilter(auth.ctx) },
      orderBy: { expiresOn: "desc" },
      select: { licenceNumber: true }
    })
  ]);
  return {
    ctx: auth.ctx,
    organisationName: organisation?.name ?? "Vince AI Workforce",
    licenceNumber: licence?.licenceNumber && licence.licenceNumber !== "PENDING-SETUP" ? licence.licenceNumber : undefined
  };
}
