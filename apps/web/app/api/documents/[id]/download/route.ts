import { NextResponse } from "next/server";
import { NotFoundError, scopedEmployerFilter, tenantClient } from "@vw/db";
import { authProblem, currentContext } from "@/lib/auth-context";
import { getSignedDownloadForDocument } from "@/lib/documents-service";
import { logEvent } from "@/lib/logger";
import {
  R2NotConfiguredError,
  getDevMemoryObject,
  isDevMemoryStorageEnabled,
  sanitiseFileName,
  verifyDevDownloadToken
} from "@/lib/r2-storage";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);

  const { searchParams } = new URL(req.url);
  const devToken = searchParams.get("devToken");
  if (searchParams.get("raw") === "1" && devToken && isDevMemoryStorageEnabled()) {
    const claims = verifyDevDownloadToken(devToken);
    if (!claims) {
      return NextResponse.json({ title: "Invalid or expired download token", status: 403 }, { status: 403 });
    }
    const doc = await tenantClient(auth.ctx).documentObject.findFirst({
      where: {
        id,
        organisationId: auth.ctx.organisationId,
        deletedAt: null,
        employer: scopedEmployerFilter(auth.ctx)
      },
      select: { r2Key: true }
    });
    if (!doc || doc.r2Key !== claims.key) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    const blob = getDevMemoryObject(doc.r2Key);
    if (!blob) {
      return NextResponse.json({ title: "Document not found in dev memory store", status: 404 }, { status: 404 });
    }
    return new NextResponse(Buffer.from(blob.body), {
      status: 200,
      headers: {
        "content-type": claims.contentType,
        "content-disposition": `attachment; filename="${sanitiseFileName(claims.fileName)}"`,
        "x-content-type-options": "nosniff",
        "cache-control": "no-store"
      }
    });
  }

  try {
    const signed = await getSignedDownloadForDocument({
      ctx: auth.ctx,
      documentId: id,
      expiresInSeconds: 120
    });

    const parsedSignedUrl = new URL(signed.url);
    const issuedDevToken = parsedSignedUrl.searchParams.get("devToken");
    const effectiveUrl =
      issuedDevToken && isDevMemoryStorageEnabled()
        ? `${parsedSignedUrl.origin}/api/documents/${encodeURIComponent(id)}/download?raw=1&devToken=${encodeURIComponent(issuedDevToken)}`
        : signed.url;

    if (searchParams.get("mode") === "json") {
      return NextResponse.json({ ...signed, url: effectiveUrl }, { headers: { "cache-control": "no-store" } });
    }
    return NextResponse.redirect(effectiveUrl, {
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
