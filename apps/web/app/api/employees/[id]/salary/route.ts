import { NextResponse } from "next/server";
import { z } from "zod";
import { poundsToPence, pence } from "@vw/core";
import { NotFoundError, assertEmployeeInScope, tenantClient } from "@vw/db";
import { assertIsoDate } from "@vw/workdays";
import { applyChange } from "@/lib/obligations-service";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoChangeSalary } from "@/lib/demo-store";

export const runtime = "nodejs";

const body = z.object({
  newAnnualSalaryPounds: z.number().positive(),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

/**
 * Change an employee's salary.
 *
 * This is the endpoint that demonstrates the whole product: a salary change
 * is a payroll event, an HR event AND — when the employee is sponsored and
 * the new figure diverges from their Certificate of Sponsorship — a Home
 * Office reporting duty with a 10-working-day deadline.
 *
 * The change and the duty commit in one transaction. A salary change that
 * lands without its reporting duty is exactly the failure mode this product
 * exists to prevent.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (isDemoDeployment()) {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { type: "about:blank", title: "Validation failed", status: 422, errors: parsed.error.issues },
        { status: 422 }
      );
    }
    const demo = demoChangeSalary(id, parsed.data.newAnnualSalaryPounds, parsed.data.effectiveDate);
    if (!demo) return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    return NextResponse.json({
      employeeId: id,
      fromPence: demo.fromPence,
      toPence: demo.toPence,
      obligationsCreated: demo.obligationsCreated.map((o) => ({
        ruleId: o.ruleId,
        title: o.title,
        dueOn: o.dueOn,
        workingDaysAllowed: o.workingDaysAllowed,
        action: o.action,
        trace: o.trace
      }))
    });
  }

  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { type: "about:blank", title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  const ctx = auth.ctx;
  try {
    await assertEmployeeInScope(ctx, id);   // throws NotFoundError -> 404, never 403
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    throw err;
  }

  const employee = await tenantClient(ctx).employee.findUniqueOrThrow({ where: { id } });
  const fromPence = pence(employee.annualSalaryPence);
  const toPence = poundsToPence(parsed.data.newAnnualSalaryPounds);
  const on = assertIsoDate(parsed.data.effectiveDate);

  const obligations = await applyChange({
    ctx,
    employeeId: id,
    change: { kind: "salary_changed", on, fromPence, toPence },
    today: assertIsoDate(new Date().toISOString().slice(0, 10)),
    triggeredByEntityType: "Employee",
    triggeredByEntityId: id,
    mutate: async (tx) => {
      await tx.employee.update({ where: { id }, data: { annualSalaryPence: toPence } });
    }
  });

  return NextResponse.json({
    employeeId: id,
    fromPence,
    toPence,
    obligationsCreated: obligations.map((o) => ({
      ruleId: o.ruleId,
      title: o.title,
      dueOn: o.dueOn,
      workingDaysAllowed: o.workingDaysAllowed,
      action: o.action,
      trace: o.trace
    }))
  });
}
