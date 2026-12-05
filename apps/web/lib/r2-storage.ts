import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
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
  const endpointOrAccount = Boolean(process.env["R2_ACCOUNT_ID"] || process.env["R2_ENDPOINT"]);
  return Boolean(
    endpointOrAccount &&
    process.env["R2_ACCESS_KEY_ID"] &&
    process.env["R2_SECRET_ACCESS_KEY"] &&
    process.env["R2_BUCKET"]
  );
}

/**
 * In-memory zero-cost document storage for local development and tests ONLY.
 * Strictly blocked in production (`NODE_ENV === "production"` or `VERCEL_ENV === "production"`).
 */
export function isDevMemoryStorageEnabled(): boolean {
  return (
    process.env["DEV_STORAGE_DRIVER"] === "memory" &&
    process.env["NODE_ENV"] !== "production" &&
    process.env["VERCEL_ENV"] !== "production"
  );
}

export function isDocumentStorageConfigured(): boolean {
  return isR2Configured() || isDevMemoryStorageEnabled();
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
let cachedEndpointKey = "";

export interface StoredDevObject {
  body: Uint8Array;
  contentType: string;
  sha256: string;
}

const globalDevStore = globalThis as typeof globalThis & {
  __vwDevMemoryObjects?: Map<string, StoredDevObject>;
};

function devObjectMap(): Map<string, StoredDevObject> {
  if (!globalDevStore.__vwDevMemoryObjects) {
    globalDevStore.__vwDevMemoryObjects = new Map();
  }
  return globalDevStore.__vwDevMemoryObjects;
}

export function getDevMemoryObject(key: string): StoredDevObject | null {
  if (!isDevMemoryStorageEnabled()) return null;
  return devObjectMap().get(key) ?? null;
}

interface DevDownloadClaims {
  key: string;
  fileName: string;
  contentType: string;
  exp: number;
}

function devSigningSecret(): string {
  return process.env["AUTH_SECRET"] || "dev-only-ephemeral-memory-storage-secret";
}

export function signDevDownloadToken(claims: DevDownloadClaims): string {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = createHmac("sha256", devSigningSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDevDownloadToken(token: string): DevDownloadClaims | null {
  if (!isDevMemoryStorageEnabled()) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", devSigningSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<DevDownloadClaims>;
    if (
      typeof parsed.key !== "string" ||
      typeof parsed.fileName !== "string" ||
      typeof parsed.contentType !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed as DevDownloadClaims;
  } catch {
    return null;
  }
}

export function createDevMemoryStorage(): R2StorageAdapter {
  return {
    async putObject(args) {
      if (!isDevMemoryStorageEnabled()) throw new R2NotConfiguredError();
      devObjectMap().set(args.key, {
        body: new Uint8Array(args.body),
        contentType: args.contentType,
        sha256: args.sha256
      });
    },
    async getSignedDownloadUrl(args) {
      if (!isDevMemoryStorageEnabled()) throw new R2NotConfiguredError();
      const ttl = Math.max(30, Math.min(300, args.expiresInSeconds));
      const token = signDevDownloadToken({
        key: args.key,
        fileName: sanitiseFileName(args.fileName),
        contentType: args.contentType,
        exp: Math.floor(Date.now() / 1000) + ttl
      });
      const baseUrl = (process.env["APP_URL"] || "http://localhost:3000").replace(/\/+$/, "");
      return `${baseUrl}/api/documents/__dev__/download?raw=1&devToken=${encodeURIComponent(token)}`;
    },
    async deleteObject(key) {
      if (!isDevMemoryStorageEnabled()) throw new R2NotConfiguredError();
      devObjectMap().delete(key);
    }
  };
}

function r2Client(): { client: S3Client; bucket: string } {
  if (!isR2Configured()) throw new R2NotConfiguredError();
  const accountId = env.R2_ACCOUNT_ID;
  const customEndpoint = process.env["R2_ENDPOINT"];
  const accessKeyId = env.R2_ACCESS_KEY_ID!;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY!;
  const bucket = env.R2_BUCKET!;
  const endpoint = customEndpoint || `https://${accountId!}.r2.cloudflarestorage.com`;
  const configKey = `${endpoint}:${bucket}:${accessKeyId}`;

  if (!cachedClient || cachedEndpointKey !== configKey) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint,
      forcePathStyle: Boolean(customEndpoint),
      credentials: { accessKeyId, secretAccessKey }
    });
    cachedEndpointKey = configKey;
  }
  return { client: cachedClient, bucket };
}

export function defaultR2Storage(): R2StorageAdapter {
  if (!isR2Configured() && isDevMemoryStorageEnabled()) {
    return createDevMemoryStorage();
  }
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
