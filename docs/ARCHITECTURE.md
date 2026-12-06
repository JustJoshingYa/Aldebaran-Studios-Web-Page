# Architecture & Foundational Decisions

This file records the decisions that are expensive to change later. If one of
them changes, update this file first.

## Overview

```
 ┌───────────┐  POST /api/sessions                ┌──────────────────────┐
 │  Phone    │  POST /api/sessions/:code/telemetry│  API (Node/Fastify)  │      ┌──────────────┐
 │  app      │ ─────────────────────────────────▶ │  DigitalOcean App    │ ───▶ │ Tiger Data   │
 └───────────┘                                    │  Platform "service"  │      │ (Postgres +  │
                                                  └──────────▲───────────┘      │ TimescaleDB) │
 ┌───────────┐  GET  /api/sessions/:code/...                 │                  └──────────────┘
 │  Browser  │ ──────────────────────────────────────────────┘
 │  (Vite +  │  GET /, /telemetry/:code  ┌───────────────────────────────┐
 │  React)   │ ◀──────────────────────── │ DO App Platform "static site" │
 └───────────┘                           └───────────────────────────────┘
        Domain (Porkbun) ──DNS──▶ DigitalOcean App
```

One DigitalOcean App with two components on the same domain:

| Path      | Component    | Source  |
|-----------|--------------|---------|
| `/api/*`  | service      | `api/`  |
| `/*`      | static site  | `web/`  |

Because both share one origin, the browser needs no CORS setup.

## Decisions

| # | Decision | Why |
|---|----------|-----|
| D1 | **Phones never talk to Tiger Data directly**; they POST to our API. | DB credentials never ship in an app binary. We can validate, rate-limit and change the schema without updating the phone app. |
| D2 | **One viewing code = one telemetry session** (a phone can create many). | Requested. Viewing a code shows only that session. |
| D3 | **The phone generates the code**, plus a secret **write key**. | Requested. The phone can show the code at once, even offline. The write key stops anyone who learns a code from uploading fake data to it. |
| D4 | **Code format:** 12 characters of Crockford Base32 (`0-9 A-Z` without `I L O U`), shown as `XXXX-XXXX-XXXX`. Stored canonical: upper-case, no dashes. | 60 bits of randomness, so codes can't be guessed or enumerated. The alphabet avoids characters people confuse when typing. |
| D5 | **Session data is public**; no accounts. The `/telemetry` page lists every active session (uploaded in the last 5 minutes), and anyone with a code can view that session's telemetry and download its model. | Telemetry and models are not sensitive, and a public list makes the demo work without a phone in hand. Codes therefore work as labels, not secrets. Uploads stay protected by the write key (D3). Adding accounts later is additive. |
| D6 | **Flexible telemetry schema:** `(time, session_code, metric, value, data jsonb)`. | We don't know the exact metrics yet. Numeric series go in `metric`/`value`, and anything else goes in `data`. New metrics need no migration. |
| D7 | **Frontend:** Vite + React + TypeScript, React Router, Recharts. | Familiar tooling, and charts are easy. |
| D8 | **API:** Node 22 + TypeScript + Fastify + `pg`. | Same language as the frontend. Fastify has built-in JSON-schema validation. |
| D9 | **`web/` and `api/` are independent npm packages** (no workspaces). | Each DO component builds from its own folder with its own lockfile, which avoids monorepo build surprises on App Platform. |
| D10 | **DNS:** move the Porkbun domain's nameservers to DigitalOcean. | DO then issues the TLS certificates and points the bare domain (`example.com`) at the app automatically. Porkbun ALIAS records also work if you'd rather keep DNS there. |
| D11 | *(Planned)* **STL models are stored in a private DigitalOcean Spaces bucket**, one file per session at `sessions/<code>/model.stl`, holding only the latest upload. The API is the only thing that reads or writes the bucket: uploads and downloads both go through it. `sessions.model_updated_at` records whether a model exists. | Models are 1–20 MB: too big to keep in Tiger Data, cheap in Spaces. Passing files through the API keeps them on our own domain, so the 3D preview needs no CORS setup on the bucket. Keeping only the latest model means no version history to manage. |
| D12 | *(Planned)* **The headset uploads a model only when the user presses an Upload button** (`PUT /api/sessions/:code/model`, write key required, binary STL, about 25 MB limit on that route only). An upload also counts as session activity. | The user decides when the website's copy is up to date. A person is waiting on the result, so the app shows progress and success or an error. |
| D13 | *(Planned)* **A model lives only as long as its session is active.** It is deleted when the app reports it closed (`POST /api/sessions/:code/end`, which also sets `sessions.ended_at`), or 5 minutes after the session's last upload, whichever comes first. An API cleanup task runs every 60 seconds to enforce this. Telemetry readings are kept. | Matches the active list's 5-minute window, so a model is downloadable exactly while its session is listed. Android and Quest can kill an app without warning, so the close message is best-effort and the cleanup task is the guarantee. Spaces' own expiry rules work in whole days, too coarse for 5 minutes. |

## Session/code protocol (phone side)

1. When a recording session starts, the phone generates, **using a cryptographically
   secure RNG** (Android `SecureRandom`, iOS `SecRandomCopyBytes`):
   - `code`: 12 Crockford Base32 characters
   - `writeKey`: 32+ random bytes, hex or base64url encoded
2. `POST /api/sessions` with `{ code, writeKey, device? }` claims the code.
   - `201` means claimed. `409` means the code is already taken (astronomically rare), so generate a new one.
3. Upload readings in batches:
   `POST /api/sessions/:code/telemetry` with header `Authorization: Bearer <writeKey>`.
4. Show the code to the user as `XXXX-XXXX-XXXX`. The session also appears in the website's
   active list while it keeps uploading.
5. *(Planned, D12)* When the user presses **Upload**, export a binary STL and
   `PUT /api/sessions/:code/model` with the same `Authorization` header.
6. *(Planned, D13)* When the app closes, send `POST /api/sessions/:code/end` (best-effort;
   don't block closing on it).
7. *(Planned, D13)* Keep the session active while the app is open. Anything quiet for more
   than 5 minutes leaves the active list and loses its model.

The server stores only a SHA-256 hash of the write key, never the key itself.

Full request/response shapes: [`telemetry-api.md`](telemetry-api.md).

## Open questions (safe to decide later)

- Which metrics the phone actually sends. The schema already handles any of them.
- Telemetry retention. Readings are kept after a session ends (D13). Timescale can drop old
  data automatically with `add_retention_policy`.
- Whether the app sends telemetry continuously or only on events. If only on events, it needs
  a periodic "heartbeat" reading, or idle sessions lose their model after 5 minutes (D13).
- Live session page. The active list refreshes every 20 seconds; the session page loads once.

Decided since the first version: sessions end both explicitly and by timeout (D13).
