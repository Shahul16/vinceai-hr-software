import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { assertEmployeeInScope, prisma, recordAudit } from "@vw/db";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  employeeId: z.string().min(1),
  project: z.string().trim().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.number().min(0.5).max(24)
});

export async function POST(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const employerId = await assertEmployeeInScope(auth.ctx, parsed.data.employeeId);
  const employee = await prisma.employee.findUniqueOrThrow({
    where: { id: parsed.data.employeeId },
    select: { forename: true, surname: true }
  });

  const entryId = randomUUID();
  const payload = {
    entryId,
    employeeId: parsed.data.employeeId,
    employeeName: `${employee.forename} ${employee.surname}`,
    project: parsed.data.project,
    date: parsed.data.date,
    hours: parsed.data.hours,
    status: "logged" as const
  };

  await recordAudit({
    ctx: auth.ctx,
    employerId,
    action: "timesheet.logged",
    entityType: "Timesheet",
    entityId: entryId,
    after: payload
  });

  return NextResponse.json({ id: entryId, ...payload }, { status: 201 });
}
