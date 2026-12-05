import { createHash, randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MiB

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
]);

export type DocumentCategory = "right_to_work" | "immigration" | "sponsorship" | "hr";

export class R2NotConfiguredError extends Error {
  constructor() {
    super("Private document storage (Cloudflare R2) is not configured.");
    this.name = "R2NotConfiguredError";
  }
}

export class DocumentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentValidationError";
  }
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env["R2_ACCOUNT_ID"] &&
    process.env["R2_ACCESS_KEY_ID"] &&
    process.env["R2_SECRET_ACCESS_KEY"] &&
    process.env["R2_BUCKET"]
  );
}

export function detectMimeFromMagicBytes(bytes: Uint8Array): string | null {
  if (bytes.length >= 5) {
    if (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    ) {
      return "application/pdf";
    }
  }
  if (bytes.length >= 4) {
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return "image/png";
    }
  }
  if (bytes.length >= 3) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
    const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (riff === "RIFF" && webp === "WEBP") {
      return "image/webp";
    }
  }
  return null;
}

export function validateDocumentPayload(args: {
  fileName: string;
  declaredMimeType: string;
  bytes: Uint8Array;
}): { mimeType: string; sha256: string; safeFileName: string } {
  if (args.bytes.byteLength === 0) {
    throw new DocumentValidationError("Uploaded file is empty.");
  }
  if (args.bytes.byteLength > MAX_DOCUMENT_BYTES) {
    throw new DocumentValidationError("File exceeds the 10 MiB evidence upload limit.");
  }

  const normalizedDeclared = args.declaredMimeType.trim().toLowerCase();
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(normalizedDeclared)) {
    throw new DocumentValidationError("Only PDF, JPEG, PNG, and WebP files are accepted.");
  }

  const sniffed = detectMimeFromMagicBytes(args.bytes);
  if (!sniffed || sniffed !== normalizedDeclared) {
    throw new DocumentValidationError("File contents do not match the declared file type.");
  }

  return {
    mimeType: sniffed,
    sha256: sha256Hex(args.bytes),
    safeFileName: sanitiseFileName(args.fileName)
  };
}

export function sanitiseFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "document";
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, "_").replace(/_{2,}/g, "_").slice(0, 96);
  return cleaned || "document";
}

export function buildPrivateR2Key(args: {
  organisationId: string;
  employerId: string;
  employeeId: string;
  category: DocumentCategory;
  safeFileName: string;
}): string {
  return [
    "orgs",
    args.organisationId,
    "employers",
    args.employerId,
    "employees",
    args.employeeId,
    args.category,
    `${randomUUID()}-${args.safeFileName}`
  ].join("/");
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export interface R2StorageAdapter {
  putObject(args: {
    key: string;
    body: Uint8Array;
    contentType: string;
    sha256: string;
  }): Promise<void>;
  getSignedDownloadUrl(args: {
    key: string;
    fileName: string;
    contentType: string;
    expiresInSeconds: number;
  }): Promise<string>;
  deleteObject(key: string): Promise<void>;
}

let cachedClient: S3Client | null = null;

function r2Client(): { client: S3Client; bucket: string } {
  if (!isR2Configured()) throw new R2NotConfiguredError();
  const accountId = env.R2_ACCOUNT_ID!;
  const accessKeyId = env.R2_ACCESS_KEY_ID!;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY!;
  const bucket = env.R2_BUCKET!;

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey }
    });
  }
  return { client: cachedClient, bucket };
}

export function defaultR2Storage(): R2StorageAdapter {
  return {
    async putObject(args) {
      const { client, bucket } = r2Client();
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: args.key,
          Body: args.body,
          ContentType: args.contentType,
          Metadata: { sha256: args.sha256 }
        })
      );
    },
    async getSignedDownloadUrl(args) {
      const { client, bucket } = r2Client();
      const ttl = Math.max(30, Math.min(300, args.expiresInSeconds));
      const cmd = new GetObjectCommand({
        Bucket: bucket,
        Key: args.key,
        ResponseContentType: args.contentType,
        ResponseContentDisposition: `attachment; filename="${sanitiseFileName(args.fileName)}"`
      });
      return getSignedUrl(client, cmd, { expiresIn: ttl });
    },
    async deleteObject(key) {
      const { client, bucket } = r2Client();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    }
  };
}
