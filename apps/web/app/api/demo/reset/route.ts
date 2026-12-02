import { NextResponse } from "next/server";
import { isDemoDeployment } from "@/lib/env";
import { resetDemoStore } from "@/lib/demo-store";

export const runtime = "nodejs";

export async function POST() {
  if (!isDemoDeployment()) {
    return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  }
  resetDemoStore();
  return NextResponse.json({ ok: true });
}
