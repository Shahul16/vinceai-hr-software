/**
 * Password policy, following NCSC and OWASP guidance rather than folklore.
 *
 * We require LENGTH and check against known breaches. We do NOT require
 * mixed case, digits and symbols, and we do NOT force rotation — both push
 * people towards `Password1!` and sticky notes, which is worse than a long
 * passphrase they can remember.
 */
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;   // bound the argon2 input

export type PasswordProblem =
  | { code: "too_short"; message: string }
  | { code: "too_long"; message: string }
  | { code: "breached"; message: string };

export function checkPasswordShape(password: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      code: "too_short",
      message: `Use at least ${MIN_PASSWORD_LENGTH} characters. A memorable phrase of three or four words is stronger than a short password with symbols in it.`
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { code: "too_long", message: `Passwords must be at most ${MAX_PASSWORD_LENGTH} characters.` };
  }
  return null;
}

/**
 * RFC 3174 SHA-1 digest used exclusively for the Have I Been Pwned k-anonymity
 * range API (which indexes breached passwords by 5-character SHA-1 prefix).
 * Application password storage always uses Argon2id (`packages/auth/src/password.ts`).
 */
function hibpRangeSha1Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000);
  const bitLenLo = (bytes.length * 8) >>> 0;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i++) {
      const n = (w[i - 3] ?? 0) ^ (w[i - 8] ?? 0) ^ (w[i - 14] ?? 0) ^ (w[i - 16] ?? 0);
      w[i] = (n << 1) | (n >>> 31);
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + (w[i] ?? 0)) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  return [h0, h1, h2, h3, h4]
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("")
    .toUpperCase();
}

/**
 * Check the password against Have I Been Pwned using k-anonymity: only the
 * first five characters of the SHA-1 hash leave this process, so the password
 * itself is never sent anywhere.
 *
 * Fails OPEN. If HIBP is unreachable we allow the password rather than
 * locking a customer out of their compliance records because a third-party
 * API is down — the shape rules above still apply.
 */
export async function isBreachedPassword(
  password: string,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  try {
    const sha1 = hibpRangeSha1Hex(password);
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    const res = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return false;

    const body = await res.text();
    for (const line of body.split("\n")) {
      const [hashSuffix, count] = line.trim().split(":");
      if (hashSuffix === suffix && Number(count ?? 0) > 0) return true;
    }
    return false;
  } catch {
    return false;   // fail open, deliberately
  }
}

export async function validatePassword(
  password: string,
  fetchImpl?: typeof fetch
): Promise<PasswordProblem | null> {
  const shape = checkPasswordShape(password);
  if (shape) return shape;

  if (await isBreachedPassword(password, fetchImpl)) {
    return {
      code: "breached",
      message: "This password has appeared in a known data breach. Please choose a different one."
    };
  }
  return null;
}
