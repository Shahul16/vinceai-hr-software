import { NextResponse } from "next/server";
import { NotFoundError } from "@vw/db";
import { assertCanWrite, authProblem, currentContext } from "@/lib/auth-context";
import { listEmployeeDocuments, uploadEmployeeDocument } from "@/lib/documents-service";
import { logEvent } from "@/lib/logger";
import { DocumentValidationError, R2NotConfiguredError, type DocumentCategory } from "@/lib/r2-storage";

export const runtime = "nodejs";

const VALID_CATEGORIES = new Set<DocumentCategory>(["right_to_work", "immigration", "sponsorship", "hr"]);

export async function GET(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);

  const { searchParams } = new URL(req.url);
  const employeeId = searchParams.get("employeeId") ?? undefined;

  try {
    const documents = await listEmployeeDocuments(auth.ctx, employeeId);
    return NextResponse.json({ documents });
  } catch (err) {
    if (err instanceof NotFoundError) {
      return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
    }
    logEvent("error", "documents.list.error", { error: err });
    return NextResponse.json({ title: "Could not list documents", status: 500 }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanWrite(auth.ctx);
  if (denied) return denied;

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Submit multipart/form-data with file, employeeId, and category." },
      { status: 422 }
    );
  }

  const employeeId = String(form.get("employeeId") ?? "").trim();
  const categoryRaw = String(form.get("category") ?? "").trim() as DocumentCategory;
  const file = form.get("file");

  if (!employeeId || !VALID_CATEGORIES.has(categoryRaw) || !(file instanceof File)) {
    return NextResponse.json(
      {
        title: "Validation failed",
        status: 422,
        detail: "Provide employeeId, a valid category (right_to_work, immigration, sponsorship, hr), and a PDF/JPEG/PNG/WebP file."
      },
      { status: 422 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  try {
    const document = await uploadEmployeeDocument({
      ctx: auth.ctx,
      employeeId,
      category: categoryRaw,
      fileName: file.name || "evidence.bin",
      mimeType: file.type,
      bytes
    });
    return NextResponse.json({ document }, { status: 201 });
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
    if (err instanceof DocumentValidationError) {
      return NextResponse.json(
        { title: "Invalid evidence file", status: 422, detail: err.message },
        { status: 422 }
      );
    }
    logEvent("error", "documents.upload.error", { error: err });
    return NextResponse.json({ title: "Upload failed", status: 500 }, { status: 500 });
  }
}
