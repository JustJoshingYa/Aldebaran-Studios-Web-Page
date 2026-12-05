import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Crockford Base32 alphabet: no I, L, O, U. See docs/ARCHITECTURE.md (D4). */
export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_LENGTH = 12;
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{12}$/;

/**
 * Turns user input like "k7qf-9xm2-pr4d" into canonical "K7QF9XM2PR4D".
 * Applies Crockford's forgiving decoding (I/L -> 1, O -> 0). Returns null if invalid.
 */
export function normalizeCode(input: string): string | null {
  const c = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");
  return CODE_RE.test(c) ? c : null;
}

export function formatCode(code: string): string {
  return code.match(/.{1,4}/g)!.join("-");
}

/** Used by the seed script. Phones implement the same thing natively. */
export function generateCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = "";
  for (const b of bytes) out += CODE_ALPHABET[b & 31];
  return out;
}

export function generateWriteKey(): string {
  return randomBytes(32).toString("base64url");
}

export function hashWriteKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function writeKeyMatches(key: string, storedHash: string): boolean {
  const a = Buffer.from(hashWriteKey(key), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
