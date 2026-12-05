import { NextResponse } from "next/server";
import { z } from "zod";
import { NotFoundError, assertEmployeeInScope, tenantClient } from "@vw/db";
import { assertIsoDate } from "@vw/workdays";
import { applyChange } from "@/lib/obligations-service";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  jobTitle: z.string().trim().min(1).max(120).optional(),
  workLocation: z.string().trim().min(1).max(120).optional(),
  status: z.enum(["pending", "active", "left"]).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Check role, location and status inputs.", errors: parsed.error.issues },
      { status: 422 }
    );
  }

  try {
    await assertEmployeeInScope(auth.ctx, id);
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    throw err;
  }

  const db = tenantClient(auth.ctx);
  const existing = await db.employee.findUniqueOrThrow({
    where: { id },
    select: { jobTitle: true, workLocation: true, status: true, leavingDate: true }
  });

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const createdObligations: Array<{ ruleId: string; title: string }> = [];

  const nextJobTitle = parsed.data.jobTitle ?? existing.jobTitle;
  const nextLocation = parsed.data.workLocation ?? existing.workLocation;
  const nextStatus = parsed.data.status ?? existing.status;

  if (nextJobTitle !== existing.jobTitle) {
    const obs = await applyChange({
      ctx: auth.ctx,
      employeeId: id,
      change: { kind: "job_title_changed", on: today, from: existing.jobTitle, to: nextJobTitle },
      today,
      triggeredByEntityType: "Employee",
      triggeredByEntityId: id,
      mutate: async (tx) => {
        await tx.employee.update({ where: { id }, data: { jobTitle: nextJobTitle } });
      }
    });
    createdObligations.push(...obs.map((o) => ({ ruleId: o.ruleId, title: o.title })));
  }

  if (nextLocation !== existing.workLocation) {
    const obs = await applyChange({
      ctx: auth.ctx,
      employeeId: id,
      change: { kind: "location_changed", on: today, from: existing.workLocation, to: nextLocation },
      today,
      triggeredByEntityType: "Employee",
      triggeredByEntityId: id,
      mutate: async (tx) => {
        await tx.employee.update({ where: { id }, data: { workLocation: nextLocation } });
      }
    });
    createdObligations.push(...obs.map((o) => ({ ruleId: o.ruleId, title: o.title })));
  }

  if (nextStatus !== existing.status) {
    if (nextStatus === "left") {
      const obs = await applyChange({
        ctx: auth.ctx,
        employeeId: id,
        change: { kind: "employment_ended", on: today, reason: "Updated in workforce profile" },
        today,
        triggeredByEntityType: "Employee",
        triggeredByEntityId: id,
        mutate: async (tx) => {
          await tx.employee.update({
            where: { id },
            data: { status: "left", leavingDate: new Date(`${today}T00:00:00Z`) }
          });
        }
      });
      createdObligations.push(...obs.map((o) => ({ ruleId: o.ruleId, title: o.title })));
    } else {
      await db.employee.update({
        where: { id },
        data: { status: nextStatus, ...(nextStatus === "active" ? { leavingDate: null } : {}) }
      });
    }
  }

  return NextResponse.json({
    employeeId: id,
    obligationsCreated: createdObligations
  });
}
