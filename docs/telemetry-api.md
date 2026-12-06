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

**Keep the session active.** A session that sends nothing for 5 minutes leaves the website's active
list, and its model is deleted (see section 3). If the app only uploads when something happens,
also send a small periodic reading (e.g. `{ "metric": "heartbeat", "value": 1 }` every minute).

## 3. Upload the model

When the user presses **Upload**, export the model as a **binary** STL (ASCII STL is rejected; it is
also about 5× larger) and send the file itself as the body. Each upload replaces the previous model.

```http
PUT /api/sessions/K7QF9XM2PR4D/model
Authorization: Bearer <writeKey>
Content-Type: application/octet-stream

<binary STL bytes>
```

| Status | Meaning |
|--------|---------|
| `200` | `{ "code", "bytes", "triangles", "modelUpdatedAt" }`. Show the user it worked. |
| `400` | Not a binary STL (the message says if it looks like ASCII STL). |
| `401` / `403` | Missing or wrong write key. |
| `409` | The session has ended (section 4). |
| `413` | Larger than 25 MB. |
| `415` | Wrong `Content-Type`; it must be `application/octet-stream`. |
| `429` | More than 10 model uploads per minute. |

An upload counts as activity. The model stays downloadable while the session is active: it is
deleted 5 minutes after the session's last upload of any kind, or when the session ends.
A person is waiting on this upload, so show progress, then success or an error with a retry button.

## 4. End the session

When the app closes, tell the server. This deletes the model straight away and removes the
session from the active list. Send no body.

```http
POST /api/sessions/K7QF9XM2PR4D/end
Authorization: Bearer <writeKey>
```

| Status | Meaning |
|--------|---------|
| `200` | `{ "code", "endedAt" }`. Safe to send more than once. |
| `401` / `403` | Missing or wrong write key. |

This is best-effort: Android and Quest can close an app without warning, so don't block closing on
it. Sessions that never send it are cleaned up 5 minutes after their last upload anyway.
After ending, model uploads are refused with `409`. Telemetry uploads are still accepted, so readings
queued offline before the app closed can arrive late.

## Read endpoints (used by the website)

- `GET /api/sessions?activeMinutes=5` returns `{ sessions }`: sessions active in the last N minutes
  (1–1440, default 5) that haven't ended, newest first, at most 100.
- `GET /api/sessions/:code` returns session info and the list of metrics with counts, plus
  `endedAt`, and `modelUpdatedAt` (null when there is no downloadable model).
- `GET /api/sessions/:code/telemetry?metric=&from=&to=` returns `{ points, truncated }`, up to 10,000 points.
- `GET /api/sessions/:code/model` downloads the STL (`Content-Disposition: attachment`), or `404`
  when the session has no available model.
