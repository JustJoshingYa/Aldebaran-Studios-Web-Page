# Telemetry API (for the phone app)

Base URL: `https://<your-domain>/api` (locally `http://localhost:3000/api`).
All bodies are JSON. Errors look like `{ "error": "message" }`.

## 1. Start a session

Generate the following on the phone with a **cryptographically secure** RNG:

| Field | Format |
|-------|--------|
| `code` | 12 characters from `0123456789ABCDEFGHJKMNPQRSTVWXYZ` (Crockford Base32). Pick each character as `alphabet[randomByte & 31]`. |
| `writeKey` | 32 random bytes, base64url or hex encoded (≥ 32 characters). Keep it on the device and never show it. |

```http
POST /api/sessions
Content-Type: application/json

{ "code": "K7QF9XM2PR4D", "writeKey": "…", "device": { "model": "Pixel 9", "os": "Android 16", "app": "1.0.0" } }
```

| Status | Meaning |
|--------|---------|
| `201` | `{ "code": "K7QF9XM2PR4D", "display": "K7QF-9XM2-PR4D" }`. Show `display` to the user. |
| `409` | Code already taken. Generate a new one and retry. |
| `400` | Malformed code or body. |

`device` is free-form. Every key appears on the website's session page.

## 2. Upload readings

Upload readings in batches of up to 1000 points (e.g. every 30–60 s, or when the app goes to the background).

```http
POST /api/sessions/K7QF9XM2PR4D/telemetry
Authorization: Bearer <writeKey>
Content-Type: application/json

{
  "points": [
    { "time": "2026-12-05T18:00:00Z", "metric": "battery_pct", "value": 87.5 },
    { "time": "2026-12-05T18:00:00Z", "metric": "cpu_temp_c",  "value": 41.2 },
    { "time": "2026-12-05T18:00:07Z", "metric": "event", "value": null, "data": { "type": "app_open" } }
  ]
}
```

- `time`: ISO-8601 timestamp taken **on the device** when the reading happened.
- `metric`: name, 1–64 chars. Use `snake_case` with units, e.g. `battery_pct`.
- `value`: number, or `null` for non-numeric events.
- `data`: optional, any JSON.

| Status | Meaning |
|--------|---------|
| `202` | `{ "accepted": n }` |
| `403` | Unknown session or wrong write key. |
| `401` | Missing `Authorization` header. |
| `429` | Rate-limited (300 requests/min per IP). Back off and retry. |

If an upload fails (no network), keep the points and retry later. Timestamps come from the device, so late uploads still land in the right place.

## Read endpoints (used by the website)

- `GET /api/sessions/:code` returns session info and the list of metrics with counts.
- `GET /api/sessions/:code/telemetry?metric=&from=&to=` returns `{ points, truncated }`, up to 10,000 points.
