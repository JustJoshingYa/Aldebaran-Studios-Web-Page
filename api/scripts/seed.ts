// Creates a demo session with fake readings, going through the real HTTP API
// the same way a phone would. Start the API first (npm run dev), then: npm run db:seed
import { formatCode, generateCode, generateWriteKey } from "../src/code.js";

const BASE = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 3000}/api`;
const code = generateCode();
const writeKey = generateWriteKey();

async function post(path: string, body: unknown, auth?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}

await post("/sessions", { code, writeKey, device: { model: "Demo Phone", os: "Android 16", app: "0.1.0" } });

const start = Date.now() - 60 * 60 * 1000; // last hour, one reading per 30s
const points = [];
let battery = 92;
for (let i = 0; i < 120; i++) {
  const time = new Date(start + i * 30_000).toISOString();
  battery = Math.max(5, battery - Math.random() * 0.3);
  points.push(
    { time, metric: "battery_pct", value: +battery.toFixed(1) },
    { time, metric: "cpu_temp_c", value: +(38 + 6 * Math.sin(i / 10) + Math.random() * 2).toFixed(1) },
    { time, metric: "signal_dbm", value: Math.round(-70 - Math.random() * 25) },
  );
}
points.push({ time: new Date(start + 45 * 60_000).toISOString(), metric: "event", value: null, data: { type: "app_open" } });

await post(`/sessions/${code}/telemetry`, { points }, writeKey);
console.log(`Seeded ${points.length} points. View code: ${formatCode(code)}`);
