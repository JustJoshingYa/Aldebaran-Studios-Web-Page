// Phase 1 checkpoint: proves the Spaces keys, bucket, region and helpers in src/storage.ts work.
// Uses a fixed test code, so it never touches a real session's model.
// Run:  npm run check:storage
import { deleteModel, getModel, putModel } from "../src/storage.js";

const CODE = "TEST00000000";
const content = `storage check ${new Date().toISOString()}`;

async function readAll(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks).toString("utf8");
}

let failed = false;
async function step(name: string, fn: () => Promise<boolean>) {
  try {
    const ok = await fn();
    console.log(`  ${ok ? "ok  " : "FAIL"}  ${name}`);
    if (!ok) failed = true;
  } catch (e) {
    failed = true;
    const err = e as { name?: string; message?: string };
    console.log(`  FAIL  ${name}  (${err.name}: ${err.message})`);
  }
}

await step("upload a test file", async () => {
  await putModel(CODE, Buffer.from(content));
  return true;
});
await step("download it and get the same contents", async () => {
  const m = await getModel(CODE);
  return m !== null && (await readAll(m.body)) === content;
});
await step("delete it", async () => {
  await deleteModel(CODE);
  return true;
});
await step("it is gone afterwards", async () => (await getModel(CODE)) === null);
await step("deleting a missing file still succeeds", async () => {
  await deleteModel(CODE);
  return true;
});

console.log(failed ? "\nStorage check failed." : "\nStorage check passed.");
process.exit(failed ? 1 : 0);
