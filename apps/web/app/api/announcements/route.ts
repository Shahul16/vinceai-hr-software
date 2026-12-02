import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { isDemoDeployment } from "@/lib/env";
import { demoAddAnnouncement } from "@/lib/demo-store";

export const runtime = "nodejs";

const body = z.object({
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(2).max(1000)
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

  const item = demoAddAnnouncement(parsed.data);
  return NextResponse.json(item, { status: 201 });
}
