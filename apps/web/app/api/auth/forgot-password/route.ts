import { NextResponse } from "next/server";
import { z } from "zod";
import { issuePasswordReset } from "@/lib/password-reset";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = z.object({ email: z.string().trim().email().max(320) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });
  try {
    await issuePasswordReset(parsed.data.email);
  } catch (error) {
    if (error instanceof Error && error.message.includes("Password recovery is unavailable")) {
      return NextResponse.json({ title: "Password recovery unavailable", status: 503, detail: "Email delivery is not configured yet." }, { status: 503 });
    }
    throw error;
  }
  return NextResponse.json({ ok: true });
}
