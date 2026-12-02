import { redirect } from "next/navigation";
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
      organisationName: "Vince AI Workforce Demo"
    };
  }
  const auth = await currentContext();
  if (!auth.ok) {
    redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");
  }
  const organisation = await organisationOf(auth.ctx);
  return { ctx: auth.ctx, organisationName: organisation?.name ?? "Vince AI Workforce" };
}
