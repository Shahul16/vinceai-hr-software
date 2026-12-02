import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoAddTimesheet } from "@/lib/demo-store";

export const runtime = "nodejs";

const body = z.object({
  employeeId: z.string().min(1),
  project: z.string().trim().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.number().min(0.5).max(24)
});

export async function POST(req: Request) {
  if (!isDemoDeployment()) {
    const auth = await currentContext();
    if (!auth.ok) return authProblem(auth.failure);
    const denied = assertCanWrite(auth.ctx);
    if (denied) return denied;
    return NextResponse.json({ title: "Not enabled", status: 501 }, { status: 501 });
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const entry = demoAddTimesheet(parsed.data);
  if (!entry) return NextResponse.json({ title: "Employee not found", status: 404 }, { status: 404 });
  return NextResponse.json(entry, { status: 201 });
}
