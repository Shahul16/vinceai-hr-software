/**
 * Password hashing.
 *
 * argon2id with memory-hard parameters. The cost here is deliberate: it makes
 * an offline attack on a stolen hash dump expensive. These values follow
 * OWASP's current guidance — revisit them when hardware moves, and record the
 * change, because raising them is only safe alongside a rehash-on-login path
 * (which `needsRehash` below provides).
 */
const PARAMS = {
  memoryCost: 19_456,   // 19 MiB
  timeCost: 2,
  outputLen: 32,
  parallelism: 1
} as const;

export async function hashPassword(plaintext: string): Promise<string> {
  const { hash } = await import("@node-rs/argon2");
  return hash(plaintext, PARAMS);
}

/**
 * Verify a password. Returns false on ANY failure, including a malformed
 * stored hash — never throws, so a corrupted row cannot become an auth bypass
 * via an unhandled exception higher up the stack.
 */
export async function verifyPassword(storedHash: string, plaintext: string): Promise<boolean> {
  try {
    const { verify } = await import("@node-rs/argon2");
    return await verify(storedHash, plaintext);
  } catch {
    return false;
  }
}

/** True when the stored hash used weaker parameters than we now require. */
export function needsRehash(storedHash: string): boolean {
  const m = storedHash.match(/\$m=(\d+),t=(\d+),p=(\d+)/);
  if (!m) return true;
  const [, mem, time, par] = m;
  return (
    Number(mem) < PARAMS.memoryCost ||
    Number(time) < PARAMS.timeCost ||
    Number(par) < PARAMS.parallelism
  );
}
