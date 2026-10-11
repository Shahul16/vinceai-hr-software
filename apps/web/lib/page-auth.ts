import { redirect } from "next/navigation";
import { currentContext, organisationOf } from "@/lib/auth-context";

export async function pageContext() {
  const auth = await currentContext();
  if (!auth.ok) {
    redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");
  }
  const organisation = await organisationOf(auth.ctx);
  return { ctx: auth.ctx, organisationName: organisation?.name ?? "VinceAI Workforce" };
}
