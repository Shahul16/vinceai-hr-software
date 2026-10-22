import { NextResponse } from "next/server";
import { z } from "zod";
import { issuePasswordReset } from "@/lib/password-reset";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env["DEMO_MODE"] === "true") {
    return NextResponse.json({ title: "Password recovery unavailable in demo mode", status: 503 }, { status: 503 });
  }
  const parsed = z.object({ email: z.string().trim().email().max(320) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });
  await issuePasswordReset(parsed.data.email);
  return NextResponse.json({ ok: true });
}
