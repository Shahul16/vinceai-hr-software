import { NextResponse } from "next/server";
import { NotFoundError } from "@vw/db";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { purgeExpiredDocument, RetentionActiveError } from "@/lib/documents-service";
import { logEvent } from "@/lib/logger";
import { R2NotConfiguredError } from "@/lib/r2-storage";

export const runtime = "nodejs";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  try {
    const purged = await purgeExpiredDocument({ ctx: auth.ctx, documentId: id });
    return NextResponse.json({ ok: true, ...purged });
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    if (err instanceof RetentionActiveError) {
      return NextResponse.json(
        { title: "Retention window active", status: 409, detail: err.message },
        { status: 409 }
      );
    }
    if (err instanceof R2NotConfiguredError) {
      return NextResponse.json(
        { title: "Document storage unavailable", status: 503, detail: err.message },
        { status: 503 }
      );
    }
    logEvent("error", "documents.purge.error", { error: err, documentId: id });
    return NextResponse.json({ title: "Could not remove document", status: 500 }, { status: 500 });
  }
}
