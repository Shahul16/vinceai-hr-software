import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, scopedEmployerFilter, tenantClient } from "@vw/db";
import { assertIsoDate, workingDaysBetween, type Nation } from "@vw/workdays";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoDischargeObligation } from "@/lib/demo-store";

export const runtime = "nodejs";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

const body = z.object({
  smsReference: z.string().min(1).max(64).optional(),
  waivedReason: z.string().min(10).max(500).optional()
}).refine((v) => Boolean(v.smsReference) !== Boolean(v.waivedReason), {
  message: "Provide either the SMS reference you reported under, or a reason for waiving the duty — not both."
});

/**
 * Mark a reporting duty as discharged.
 *
 * We do not submit to the Home Office — there is no SMS API — so the
 * employer reports it in SMS and records their reference here as evidence.
 * The reference is the whole point: it is what they show a compliance
 * officer, so an empty discharge would be worse than no record at all.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (isDemoDeployment()) {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { title: "Validation failed", status: 422, errors: parsed.error.issues },
        { status: 422 }
      );
    }
    const payload = parsed.data.smsReference
      ? { smsReference: parsed.data.smsReference }
      : parsed.data.waivedReason
        ? { waivedReason: parsed.data.waivedReason }
        : {};
    const result = demoDischargeObligation(id, payload);
    if (result === "not_found") return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    if (result === "conflict") {
      return NextResponse.json(
        { title: "Already closed", status: 409, detail: "This duty was already closed." },
        { status: 409 }
      );
    }
    return NextResponse.json({ id, ...result });
  }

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

  const db = tenantClient(auth.ctx);
  // Tenant-scoped fetch: out of scope behaves exactly like not existing.
  const obligation = await db.obligation.findFirst({
    where: { id, employer: scopedEmployerFilter(auth.ctx) },
    include: { employer: { select: { nation: true } } }
  });
  if (!obligation) {
    return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  }
  if (obligation.status === "discharged" || obligation.status === "waived") {
    return NextResponse.json(
      { title: "Already closed", status: 409, detail: `This duty was already ${obligation.status}.` },
      { status: 409 }
    );
  }

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const dueOn = assertIsoDate(obligation.dueOn.toISOString().slice(0, 10));
  const nation = NATION_MAP[obligation.employer.nation] ?? "england-and-wales";
  const workingDaysLate = -Math.min(0, workingDaysBetween(today, dueOn, nation));

  const updated = await db.obligation.updateMany({
    where: { id, status: { in: ["open", "in_progress"] }, employer: scopedEmployerFilter(auth.ctx) },
    data: parsed.data.smsReference
      ? {
          status: "discharged",
          smsReference: parsed.data.smsReference,
          dischargedOn: new Date(),
          dischargedByUserId: auth.ctx.userId
        }
      : {
          status: "waived",
          waivedReason: parsed.data.waivedReason ?? null,
          dischargedOn: new Date(),
          dischargedByUserId: auth.ctx.userId
        }
  });
  if (updated.count !== 1) {
    return NextResponse.json(
      { title: "Already closed", status: 409, detail: "This duty was closed by another request." },
      { status: 409 }
    );
  }
  const closed = await db.obligation.findUniqueOrThrow({ where: { id } });

  await recordAudit({
    ctx: auth.ctx,
    employerId: obligation.employerId,
    action: parsed.data.smsReference ? "obligation.discharged" : "obligation.waived",
    entityType: "Obligation",
    entityId: id,
    before: { status: obligation.status },
    after: {
      status: closed.status,
      smsReference: parsed.data.smsReference ?? null,
      waivedReason: parsed.data.waivedReason ?? null,
      workingDaysLate
    }
  });

  return NextResponse.json({
    id: closed.id,
    status: closed.status,
    workingDaysLate,
    // Recorded honestly rather than hidden. If a duty was reported late, the
    // customer needs to know before an audit tells them.
    note: workingDaysLate > 0
      ? `Recorded as reported ${workingDaysLate} working ${workingDaysLate === 1 ? "day" : "days"} after the deadline.`
      : "Recorded as reported within the deadline."
  });
}
