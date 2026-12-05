import { NextResponse } from "next/server";
import { z } from "zod";
import { NotFoundError, assertEmployeeInScope, recordAudit, scopedEmployerFilter, tenantClient } from "@vw/db";
import { assertIsoDate, isWorkingDay, workingDaysBetween, type Nation } from "@vw/workdays";
import { applyChange } from "@/lib/obligations-service";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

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
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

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

  let employerId: string;
  try {
    employerId = await assertEmployeeInScope(auth.ctx, parsed.data.employeeId);
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    throw err;
  }
  const employee = await tenantClient(auth.ctx).employee.findUniqueOrThrow({
    where: { id: parsed.data.employeeId },
    select: { nation: true }
  });
  const nation = NATION_MAP[employee.nation] ?? "england-and-wales";
  const startIso = assertIsoDate(parsed.data.startDate);
  const endIso = assertIsoDate(parsed.data.endDate);
  const todayIso = assertIsoDate(new Date().toISOString().slice(0, 10));
  const workingDays = workingDaysBetween(startIso, endIso, nation) + (isWorkingDay(startIso, nation) ? 1 : 0);

  const absenceType =
    parsed.data.leaveType === "sick"
      ? "sickness"
      : parsed.data.leaveType === "unauthorised"
        ? "unauthorised"
        : "other";
  const isAuthorised = parsed.data.leaveType !== "unauthorised";
  const formattedNotes = parsed.data.leaveType === "annual"
    ? `[annual]${parsed.data.notes ? ` ${parsed.data.notes}` : ""}`
    : parsed.data.notes || null;

  let createdAbsenceId = "";
  const obligations = await applyChange({
    ctx: auth.ctx,
    employeeId: parsed.data.employeeId,
    change: {
      kind: "absence_recorded",
      on: todayIso,
      startDate: startIso,
      endDate: endIso,
      isAuthorised
    },
    today: todayIso,
    triggeredByEntityType: "Absence",
    mutate: async (tx) => {
      const row = await tx.absence.create({
        data: {
          employeeId: parsed.data.employeeId,
          type: absenceType,
          startDate: new Date(`${startIso}T00:00:00Z`),
          endDate: new Date(`${endIso}T00:00:00Z`),
          isAuthorised,
          workingDays,
          notes: formattedNotes
        },
        select: { id: true }
      });
      createdAbsenceId = row.id;
    }
  });

  await recordAudit({
    ctx: auth.ctx,
    employerId,
    action: "leave.requested",
    entityType: "Absence",
    entityId: createdAbsenceId,
    after: {
      leaveType: parsed.data.leaveType,
      status: parsed.data.leaveType === "unauthorised" ? "approved" : "pending",
      workingDays
    }
  });

  return NextResponse.json(
    {
      id: createdAbsenceId,
      workingDays,
      obligationsCreated: obligations.map((o) => ({ ruleId: o.ruleId, title: o.title }))
    },
    { status: 201 }
  );
}

export async function PATCH(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = patchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });
  }

  const db = tenantClient(auth.ctx);
  const absence = await db.absence.findFirst({
    where: { id: parsed.data.id, employee: { deletedAt: null, employer: scopedEmployerFilter(auth.ctx) } },
    select: { id: true, employee: { select: { employerId: true } } }
  });
  if (!absence) {
    return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  }

  await db.absence.update({
    where: { id: absence.id },
    data: { isAuthorised: parsed.data.status === "approved" }
  });

  await recordAudit({
    ctx: auth.ctx,
    employerId: absence.employee.employerId,
    action: "leave.decided",
    entityType: "Absence",
    entityId: absence.id,
    after: { status: parsed.data.status }
  });

  return NextResponse.json({ id: absence.id, status: parsed.data.status });
}
