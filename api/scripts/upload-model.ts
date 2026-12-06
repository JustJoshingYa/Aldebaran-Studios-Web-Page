// Acts like the headset: creates a session, sends a reading, uploads an STL, and prints the code.
// Start the API first (npm run dev), then:
//
//   npm run model:upload                    a generated test cube
//   npm run model:upload -- part.stl        your own binary STL
//   npm run model:upload -- part.stl --end  ...then end the session, which deletes the model
//
// Set API_URL to try it against another server, e.g. https://aldebaran.ink/api
import { readFile } from "node:fs/promises";
import { formatCode, generateCode, generateWriteKey } from "../src/code.js";

const BASE = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 3000}/api`;
const args = process.argv.slice(2);
const endAfter = args.includes("--end");
const file = args.find((a) => !a.startsWith("--"));

/** A 20 mm cube as a binary STL: 12 triangles, 684 bytes. */
function cubeStl(size = 20): Buffer {
  const s = size;
  const v = [[0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0], [0, 0, s], [s, 0, s], [s, s, s], [0, s, s]];
  const faces: [number, number, number, number[]][] = [
    [0, 2, 1, [0, 0, -1]], [0, 3, 2, [0, 0, -1]], [4, 5, 6, [0, 0, 1]], [4, 6, 7, [0, 0, 1]],
    [0, 1, 5, [0, -1, 0]], [0, 5, 4, [0, -1, 0]], [3, 7, 6, [0, 1, 0]], [3, 6, 2, [0, 1, 0]],
    [0, 4, 7, [-1, 0, 0]], [0, 7, 3, [-1, 0, 0]], [1, 2, 6, [1, 0, 0]], [1, 6, 5, [1, 0, 0]],
  ];
  const buf = Buffer.alloc(84 + faces.length * 50);
  buf.write("test cube from upload-model.ts", 0, "ascii");
  buf.writeUInt32LE(faces.length, 80);
  faces.forEach(([a, b, c, n], i) => {
    let o = 84 + i * 50;
    for (const x of [...n, ...v[a], ...v[b], ...v[c]]) {
      buf.writeFloatLE(x, o);
      o += 4;
    }
  });
  return buf;
}

async function call(method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
  return JSON.parse(text);
}

const code = generateCode();
const writeKey = generateWriteKey();
const auth = { authorization: `Bearer ${writeKey}` };
const stl = file ? await readFile(file) : cubeStl();

await call("POST", "/sessions", JSON.stringify({ code, writeKey, device: { model: "Model Upload Test", os: "script" } }), {
  "content-type": "application/json",
});
await call(
  "POST",
  `/sessions/${code}/telemetry`,
  JSON.stringify({ points: [{ time: new Date().toISOString(), metric: "event", value: null, data: { type: "model_upload_test" } }] }),
  { "content-type": "application/json", ...auth },
);
const up = await call("PUT", `/sessions/${code}/model`, new Uint8Array(stl), {
  "content-type": "application/octet-stream",
  ...auth,
});

console.log(`Uploaded ${up.bytes} bytes, ${up.triangles} triangles.`);
console.log(`Session code: ${formatCode(code)}`);
console.log(`Write key:    ${writeKey}   (for trying the routes by hand with curl.exe)`);
console.log(`Model URL:    ${BASE}/sessions/${code}/model`);

if (endAfter) {
  await call("POST", `/sessions/${code}/end`, undefined, auth);
  console.log("Session ended; the model has been deleted.");
} else {
  console.log("The model stays available for 5 minutes after the last upload.");
}
