import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { scopedEmployerFilter, tenantClient, recordAudit } from "@vw/db";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(2).max(1000)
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

  const employer = await tenantClient(auth.ctx).employer.findFirst({
    where: scopedEmployerFilter(auth.ctx),
    select: { id: true }
  });

  const itemId = randomUUID();
  const createdAtIso = new Date().toISOString().slice(0, 10);
  const payload = {
    title: parsed.data.title,
    body: parsed.data.body,
    createdAtIso
  };

  await recordAudit({
    ctx: auth.ctx,
    ...(employer ? { employerId: employer.id } : {}),
    action: "announcement.published",
    entityType: "Announcement",
    entityId: itemId,
    after: payload
  });

  return NextResponse.json({ id: itemId, ...payload }, { status: 201 });
}
