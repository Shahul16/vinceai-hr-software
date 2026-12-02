import { NextResponse } from "next/server";
import { z } from "zod";
import { assertEmployeeInScope } from "@vw/db";
import { assertIsoDate } from "@vw/workdays";
import { recordRightToWorkCheck } from "@/lib/right-to-work-service";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoRecordRightToWork } from "@/lib/demo-store";

export const runtime = "nodejs";

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const body = z.object({
  method: z.enum(["manual_document", "online_share_code", "idsp_digital"]),
  performedOn: iso,
  outcome: z.enum(["confirmed", "not_confirmed"]),
  listType: z.enum(["A", "B"]).nullable().default(null),
  statusExpiresOn: iso.nullable().default(null),
  shareCodeLast4: z.string().length(4).nullable().default(null),
  evidenceKeys: z.array(z.string()).default([]),
  supersedesId: z.string().optional()
});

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
    const { supersedesId: _s, ...input } = parsed.data;
    const result = demoRecordRightToWork(id, {
      method: input.method,
      performedOn: assertIsoDate(input.performedOn),
      outcome: input.outcome,
      listType: input.listType,
      statusExpiresOn: input.statusExpiresOn ? assertIsoDate(input.statusExpiresOn) : null,
      shareCodeLast4: input.shareCodeLast4,
      evidenceKeys: input.evidenceKeys
    });
    if (!result) return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    return NextResponse.json({
      id: result.id,
      excuse: result.assessment.excuse,
      excuseExpiresOn: result.assessment.excuseExpiresOn,
      followUpDueOn: result.assessment.followUpDueOn,
      retainUntil: result.assessment.retainUntil,
      warnings: result.assessment.warnings
    });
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

  await assertEmployeeInScope(auth.ctx, id);

  const { supersedesId, ...input } = parsed.data;
  const result = await recordRightToWorkCheck({
    ctx: auth.ctx,
    employeeId: id,
    input: {
      method: input.method,
      performedOn: assertIsoDate(input.performedOn),
      outcome: input.outcome,
      listType: input.listType,
      statusExpiresOn: input.statusExpiresOn ? assertIsoDate(input.statusExpiresOn) : null,
      shareCodeLast4: input.shareCodeLast4,
      evidenceKeys: input.evidenceKeys
    },
    ...(supersedesId ? { supersedesId } : {})
  });

  return NextResponse.json({
    id: result.id,
    excuse: result.assessment.excuse,
    excuseExpiresOn: result.assessment.excuseExpiresOn,
    followUpDueOn: result.assessment.followUpDueOn,
    retainUntil: result.assessment.retainUntil,
    // Surfaced, never suppressed. A check performed late still gets recorded,
    // but the employer is told plainly what it does and does not cover.
    warnings: result.assessment.warnings
  });
}
