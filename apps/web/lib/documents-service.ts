import {
  NotFoundError, assertEmployeeInScope, recordAudit, scopedEmployerFilter,
  tenantClient, withRetentionPurgeContext, withTenantContext, type TenantContext
} from "@vw/db";
import {
  buildPrivateR2Key, defaultR2Storage, isDocumentStorageConfigured, R2NotConfiguredError,
  validateDocumentPayload, type DocumentCategory, type R2StorageAdapter
} from "./r2-storage";

export class RetentionActiveError extends Error {
  constructor(retainUntilIso: string) {
    super(`Evidence cannot be deleted before statutory retention expiry (${retainUntilIso}).`);
    this.name = "RetentionActiveError";
  }
}

export interface DocumentSummary {
  id: string;
  employeeId: string;
  category: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  r2Key: string;
  retainUntil: string;
  createdAt: string;
}

function defaultRetentionDate(category: DocumentCategory, leavingDate: Date | null): Date {
  const now = new Date();
  if (category === "right_to_work" || category === "immigration") {
    const base = leavingDate ?? now;
    const years = leavingDate ? 2 : 6;
    const d = new Date(Date.UTC(base.getUTCFullYear() + years, base.getUTCMonth(), base.getUTCDate()));
    return d;
  }
  return new Date(Date.UTC(now.getUTCFullYear() + 6, now.getUTCMonth(), now.getUTCDate()));
}

export async function uploadEmployeeDocument(args: {
  ctx: TenantContext;
  employeeId: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  storage?: R2StorageAdapter;
}): Promise<DocumentSummary> {
  if (!args.storage && !isDocumentStorageConfigured()) {
    throw new R2NotConfiguredError();
  }
  const adapter = args.storage ?? defaultR2Storage();
  const employerId = await assertEmployeeInScope(args.ctx, args.employeeId);
  const validated = validateDocumentPayload({
    fileName: args.fileName,
    declaredMimeType: args.mimeType,
    bytes: args.bytes
  });

  const employee = await tenantClient(args.ctx).employee.findUniqueOrThrow({
    where: { id: args.employeeId },
    select: { leavingDate: true }
  });

  const r2Key = buildPrivateR2Key({
    organisationId: args.ctx.organisationId,
    employerId,
    employeeId: args.employeeId,
    category: args.category,
    safeFileName: validated.safeFileName
  });
  const retainUntil = defaultRetentionDate(args.category, employee.leavingDate);

  await adapter.putObject({
    key: r2Key,
    body: args.bytes,
    contentType: validated.mimeType,
    sha256: validated.sha256
  });

  const created = await withTenantContext(args.ctx, async (tx) => {
    const doc = await tx.documentObject.create({
      data: {
        organisationId: args.ctx.organisationId,
        employerId,
        employeeId: args.employeeId,
        category: args.category,
        fileName: validated.safeFileName,
        mimeType: validated.mimeType,
        sizeBytes: args.bytes.byteLength,
        sha256: validated.sha256,
        r2Key,
        uploadedByUserId: args.ctx.userId,
        retainUntil
      }
    });

    if (args.category === "immigration") {
      await tx.immigrationDocument.create({
        data: {
          employeeId: args.employeeId,
          documentType: "immigration_evidence",
          r2Key,
          uploadedByUserId: args.ctx.userId
        }
      });
    }

    await recordAudit({
      ctx: args.ctx,
      tx,
      employerId,
      action: "document.uploaded",
      entityType: "DocumentObject",
      entityId: doc.id,
      after: {
        employeeId: args.employeeId,
        category: args.category,
        fileName: validated.safeFileName,
        mimeType: validated.mimeType,
        sizeBytes: args.bytes.byteLength,
        sha256: validated.sha256,
        retainUntil: retainUntil.toISOString().slice(0, 10)
      }
    });

    return doc;
  });

  return {
    id: created.id,
    employeeId: created.employeeId,
    category: created.category,
    fileName: created.fileName,
    mimeType: created.mimeType,
    sizeBytes: created.sizeBytes,
    sha256: created.sha256,
    r2Key: created.r2Key,
    retainUntil: created.retainUntil.toISOString().slice(0, 10),
    createdAt: created.createdAt.toISOString()
  };
}

export async function listEmployeeDocuments(
  ctx: TenantContext,
  employeeId?: string
): Promise<DocumentSummary[]> {
  if (employeeId) {
    await assertEmployeeInScope(ctx, employeeId);
  }
  const rows = await tenantClient(ctx).documentObject.findMany({
    where: {
      organisationId: ctx.organisationId,
      deletedAt: null,
      ...(employeeId ? { employeeId } : {}),
      employer: scopedEmployerFilter(ctx)
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return rows.map((row) => ({
    id: row.id,
    employeeId: row.employeeId,
    category: row.category,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    r2Key: row.r2Key,
    retainUntil: row.retainUntil.toISOString().slice(0, 10),
    createdAt: row.createdAt.toISOString()
  }));
}

export async function getSignedDownloadForDocument(args: {
  ctx: TenantContext;
  documentId: string;
  expiresInSeconds?: number;
  storage?: R2StorageAdapter;
}): Promise<{
  url: string;
  expiresInSeconds: number;
  fileName: string;
  mimeType: string;
  sha256: string;
}> {
  if (!args.storage && !isDocumentStorageConfigured()) {
    throw new R2NotConfiguredError();
  }
  const adapter = args.storage ?? defaultR2Storage();

  const doc = await tenantClient(args.ctx).documentObject.findFirst({
    where: {
      id: args.documentId,
      organisationId: args.ctx.organisationId,
      deletedAt: null,
      employer: scopedEmployerFilter(args.ctx)
    }
  });
  if (!doc) throw new NotFoundError("Document");

  const expiresInSeconds = Math.max(30, Math.min(300, args.expiresInSeconds ?? 120));
  const url = await adapter.getSignedDownloadUrl({
    key: doc.r2Key,
    fileName: doc.fileName,
    contentType: doc.mimeType,
    expiresInSeconds
  });

  await recordAudit({
    ctx: args.ctx,
    employerId: doc.employerId,
    action: "document.download_signed",
    entityType: "DocumentObject",
    entityId: doc.id,
    after: { expiresInSeconds }
  });

  return {
    url,
    expiresInSeconds,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sha256: doc.sha256
  };
}

export async function purgeExpiredDocument(args: {
  ctx: TenantContext;
  documentId: string;
  storage?: R2StorageAdapter;
}): Promise<{ id: string; deletedAt: string }> {
  if (!args.storage && !isDocumentStorageConfigured()) {
    throw new R2NotConfiguredError();
  }
  const adapter = args.storage ?? defaultR2Storage();

  const doc = await tenantClient(args.ctx).documentObject.findFirst({
    where: {
      id: args.documentId,
      organisationId: args.ctx.organisationId,
      deletedAt: null,
      employer: scopedEmployerFilter(args.ctx)
    }
  });
  if (!doc) throw new NotFoundError("Document");

  const todayIso = new Date().toISOString().slice(0, 10);
  const retainIso = doc.retainUntil.toISOString().slice(0, 10);
  if (retainIso >= todayIso) {
    throw new RetentionActiveError(retainIso);
  }

  await adapter.deleteObject(doc.r2Key);
  const now = new Date();

  await withRetentionPurgeContext(args.ctx, async (tx) => {
    await tx.documentObject.update({
      where: { id: doc.id },
      data: { deletedAt: now }
    });
    await recordAudit({
      ctx: args.ctx,
      tx,
      employerId: doc.employerId,
      action: "document.retention_purged",
      entityType: "DocumentObject",
      entityId: doc.id,
      after: { retainUntil: retainIso, purgedAt: now.toISOString() }
    });
  });

  return { id: doc.id, deletedAt: now.toISOString() };
}
