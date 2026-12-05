import { NextResponse } from "next/server";
import { NotFoundError } from "@vw/db";
import { authProblem, currentContext } from "@/lib/auth-context";
import { getSignedDownloadForDocument } from "@/lib/documents-service";
import { logEvent } from "@/lib/logger";
import { R2NotConfiguredError } from "@/lib/r2-storage";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);

  try {
    const signed = await getSignedDownloadForDocument({
      ctx: auth.ctx,
      documentId: id,
      expiresInSeconds: 120
    });

    const { searchParams } = new URL(req.url);
    if (searchParams.get("mode") === "json") {
      return NextResponse.json(signed, { headers: { "cache-control": "no-store" } });
    }
    return NextResponse.redirect(signed.url, {
      status: 302,
      headers: { "cache-control": "no-store" }
    });
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    if (err instanceof R2NotConfiguredError) {
      return NextResponse.json(
        { title: "Document storage unavailable", status: 503, detail: err.message },
        { status: 503 }
      );
    }
    logEvent("error", "documents.download.error", { error: err, documentId: id });
    return NextResponse.json({ title: "Download failed", status: 500 }, { status: 500 });
  }
}
