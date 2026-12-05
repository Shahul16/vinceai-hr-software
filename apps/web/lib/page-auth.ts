import { redirect } from "next/navigation";
import { scopedEmployerFilter, tenantClient } from "@vw/db";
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
    if (auth.failure.kind === "mfa_required") {
      redirect(auth.failure.enrolmentPending ? "/mfa/enrol" : "/login?mfa=1");
    }
    redirect("/login");
  }
  const db = tenantClient(auth.ctx);
  const [organisation, licence] = await Promise.all([
    organisationOf(auth.ctx),
    db.sponsorLicence.findFirst({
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
