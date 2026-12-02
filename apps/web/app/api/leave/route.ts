import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoAddLeave, demoUpdateLeaveStatus } from "@/lib/demo-store";

export const runtime = "nodejs";

const createBody = z.object({
  employeeId: z.string().min(1),
  leaveType: z.enum(["annual", "sick", "unauthorised"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(300).default("")
});

const patchBody = z.object({
  id: z.string().min(1),
  status: z.enum(["approved", "declined"])
});

export async function POST(req: Request) {
  if (!isDemoDeployment()) {
    const auth = await currentContext();
    if (!auth.ok) return authProblem(auth.failure);
    const denied = assertCanWrite(auth.ctx);
    if (denied) return denied;
    return NextResponse.json({ title: "Not enabled", status: 501 }, { status: 501 });
  }

  const parsed = createBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }
  if (parsed.data.endDate < parsed.data.startDate) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "End date must be on or after start date." },
      { status: 422 }
    );
  }

  const result = demoAddLeave(parsed.data);
  if (!result) return NextResponse.json({ title: "Employee not found", status: 404 }, { status: 404 });
  return NextResponse.json(result, { status: 201 });
}

export async function PATCH(req: Request) {
  if (!isDemoDeployment()) {
    const auth = await currentContext();
    if (!auth.ok) return authProblem(auth.failure);
    const denied = assertCanWrite(auth.ctx);
    if (denied) return denied;
    return NextResponse.json({ title: "Not enabled", status: 501 }, { status: 501 });
  }

  const parsed = patchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });
  }
  const updated = demoUpdateLeaveStatus(parsed.data.id, parsed.data.status);
  if (!updated) return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  return NextResponse.json(updated);
}
