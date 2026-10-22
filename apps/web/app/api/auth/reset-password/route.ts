import { NextResponse } from "next/server";
import { z } from "zod";
import { resetPassword } from "@/lib/password-reset";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = z.object({ token: z.string().min(1).max(200), password: z.string().min(12).max(256) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ title: "Validation failed", status: 422, detail: "Use a reset link and a password of at least 12 characters." }, { status: 422 });
  try {
    const result = await resetPassword(parsed.data.token, parsed.data.password);
    if (result === "invalid") return NextResponse.json({ title: "Reset link invalid", status: 400, detail: "This reset link is invalid or expired." }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ title: "Password rejected", status: 422, detail: error instanceof Error ? error.message : "Choose a different password." }, { status: 422 });
  }
}
