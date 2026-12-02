import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoUpdateEmployeeProfile } from "@/lib/demo-store";

export const runtime = "nodejs";

const body = z.object({
  jobTitle: z.string().trim().min(1).max(120).optional(),
  workLocation: z.string().trim().min(1).max(120).optional(),
  status: z.enum(["pending", "active", "left"]).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!isDemoDeployment()) {
    const auth = await currentContext();
    if (!auth.ok) return authProblem(auth.failure);
    const denied = assertCanWrite(auth.ctx);
    if (denied) return denied;
    return NextResponse.json(
      { title: "Not enabled", status: 501, detail: "Profile editing via this route is enabled in interactive demo mode." },
      { status: 501 }
    );
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const result = demoUpdateEmployeeProfile(id, {
    ...(parsed.data.jobTitle !== undefined ? { jobTitle: parsed.data.jobTitle } : {}),
    ...(parsed.data.workLocation !== undefined ? { workLocation: parsed.data.workLocation } : {}),
    ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {})
  });
  if (!result) return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });

  return NextResponse.json({
    employeeId: id,
    obligationsCreated: result.obligationsCreated.map((o) => ({ ruleId: o.ruleId, title: o.title }))
  });
}
