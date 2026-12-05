const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|credential|private.?key|mfa.?secret|nino|share.?code|database_url|api_key|r2_access|r2_secret|stripe_/i;

const CONNECTION_STRING_PATTERN = /(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi;

export function sanitiseLogString(input: string): string {
  return input
    .replace(CONNECTION_STRING_PATTERN, "$1[REDACTED]$3")
    .replace(/\b(sk_(live|test)_[A-Za-z0-9]+|re_[A-Za-z0-9_]+|whsec_[A-Za-z0-9]+)\b/g, "[REDACTED]");
}

export function redactValue(value: unknown, key?: string, depth = 0): unknown {
  if (key && SENSITIVE_KEY_PATTERN.test(key)) {
    return "[REDACTED]";
  }
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return sanitiseLogString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitiseLogString(value.message)
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactValue(item, undefined, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactValue(v, k, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  meta?: Record<string, unknown>
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? (redactValue(meta) as Record<string, unknown>) : {})
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}
