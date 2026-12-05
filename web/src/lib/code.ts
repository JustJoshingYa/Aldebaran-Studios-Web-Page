// Mirrors api/src/code.ts. See docs/ARCHITECTURE.md (D4).
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{12}$/

/** "k7qf-9xm2-pr4d" becomes "K7QF9XM2PR4D". Returns null if invalid. */
export function normalizeCode(input: string): string | null {
  const c = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
  return CODE_RE.test(c) ? c : null
}

export function formatCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code
}
