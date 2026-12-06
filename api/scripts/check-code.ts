// Self-check for src/code.ts (docs/BUILD-GUIDE.md, step 4). No database needed.
// Run:  npm run check:code
import {
  CODE_ALPHABET,
  formatCode,
  generateCode,
  generateWriteKey,
  hashWriteKey,
  normalizeCode,
  writeKeyMatches,
} from "../src/code.js";

let failed = 0;
function check(name: string, fn: () => boolean) {
  try {
    if (fn()) console.log(`  ok    ${name}`);
    else {
      failed++;
      console.log(`  FAIL  ${name}`);
    }
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${name}  (${(e as Error).message})`);
  }
}

console.log("normalizeCode");
check("lower-case with dashes", () => normalizeCode("k7qf-9xm2-pr4d") === "K7QF9XM2PR4D");
check("spaces", () => normalizeCode("K7QF 9XM2 PR4D") === "K7QF9XM2PR4D");
check("I and L become 1, O becomes 0", () => normalizeCode("IL00-0000-000O") === "110000000000");
check("too short is null", () => normalizeCode("K7QF") === null);
check("U is not allowed", () => normalizeCode("UUUU-0000-0000") === null);
check("symbols are not allowed", () => normalizeCode("K7QF-9XM2-PR4!") === null);

console.log("formatCode");
check("groups of four", () => formatCode("K7QF9XM2PR4D") === "K7QF-9XM2-PR4D");

console.log("generateCode");
check("is valid and normalizes to itself", () => {
  const c = generateCode();
  return c.length === 12 && [...c].every((ch) => CODE_ALPHABET.includes(ch)) && normalizeCode(c) === c;
});
check("is different each time", () => generateCode() !== generateCode());

console.log("write keys");
check("generateWriteKey is long enough", () => generateWriteKey().length >= 32);
check("hash is 64 hex chars", () => /^[0-9a-f]{64}$/.test(hashWriteKey("hello")));
check("hash is stable", () => hashWriteKey("hello") === hashWriteKey("hello"));
check("right key matches", () => {
  const k = generateWriteKey();
  return writeKeyMatches(k, hashWriteKey(k));
});
check("wrong key does not match", () => !writeKeyMatches("wrong", hashWriteKey(generateWriteKey())));

console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
