// Session codes and write keys. See docs/ARCHITECTURE.md (D3, D4) and docs/BUILD-GUIDE.md, step 4.
//
// Everything in this file is a pure function: no database, no HTTP. That makes it the
// easiest place to start writing backend code, because you can test it in isolation.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Crockford Base32 alphabet: digits + letters, without I, L, O, U. */
export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_LENGTH = 12;

// These imports are here so you don't have to hunt for them. Remove this line once you use them.
void [createHash, randomBytes, timingSafeEqual];

/**
 * Turn whatever a person typed into the canonical stored form, or null if it isn't a valid code.
 *
 *   normalizeCode("k7qf-9xm2-pr4d")  -> "K7QF9XM2PR4D"
 *   normalizeCode("K7QF 9XM2 PR4D")  -> "K7QF9XM2PR4D"
 *   normalizeCode("oops")            -> null
 *
 * Hints:
 *  - upper-case it, remove spaces and dashes
 *  - Crockford's forgiving rules: treat I and L as 1, and O as 0
 *  - then check it is exactly 12 characters, all from CODE_ALPHABET (a regex is easiest)
 *  - db/schema.sql has the same check in SQL; read it for the regex
 */
export function normalizeCode(input: string): string | null {
  // TODO(step 4)
  void input;
  throw new Error("TODO: normalizeCode");
}

/** "K7QF9XM2PR4D" -> "K7QF-9XM2-PR4D" (groups of 4, joined with dashes). */
export function formatCode(code: string): string {
  // TODO(step 4)
  void code;
  throw new Error("TODO: formatCode");
}

/**
 * A new random 12-character code. The phone does this natively; we need it for the seed script.
 * Hint: randomBytes(12) gives 12 random numbers 0-255. `byte & 31` turns each into 0-31,
 * which is exactly an index into CODE_ALPHABET.
 * Never use Math.random() for this: it is predictable.
 */
export function generateCode(): string {
  // TODO(step 4)
  throw new Error("TODO: generateCode");
}

/** A new secret write key: 32 random bytes encoded as base64url. */
export function generateWriteKey(): string {
  // TODO(step 4)
  throw new Error("TODO: generateWriteKey");
}

/**
 * SHA-256 of the key, as a hex string. We store only this hash, never the key,
 * so a database leak doesn't let anyone upload to sessions.
 */
export function hashWriteKey(key: string): string {
  // TODO(step 4): createHash("sha256").update(...).digest(...)
  void key;
  throw new Error("TODO: hashWriteKey");
}

/**
 * Does `key` hash to `storedHash`?
 * Compare with timingSafeEqual, not ===. === stops at the first different character, and
 * an attacker can measure that timing to guess a hash one character at a time.
 * timingSafeEqual needs two Buffers of the same length: Buffer.from(hex, "hex").
 */
export function writeKeyMatches(key: string, storedHash: string): boolean {
  // TODO(step 4)
  void key;
  void storedHash;
  throw new Error("TODO: writeKeyMatches");
}
