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
| D5 | **Anyone with a code can view it**; no accounts. | Works like an unlisted link. Fine for a pitch. Adding accounts later is additive. |
| D6 | **Flexible telemetry schema:** `(time, session_code, metric, value, data jsonb)`. | We don't know the exact metrics yet. Numeric series go in `metric`/`value`, and anything else goes in `data`. New metrics need no migration. |
| D7 | **Frontend:** Vite + React + TypeScript, React Router, Recharts. | Familiar tooling, and charts are easy. |
| D8 | **API:** Node 22 + TypeScript + Fastify + `pg`. | Same language as the frontend. Fastify has built-in JSON-schema validation. |
| D9 | **`web/` and `api/` are independent npm packages** (no workspaces). | Each DO component builds from its own folder with its own lockfile, which avoids monorepo build surprises on App Platform. |
| D10 | **DNS:** move the Porkbun domain's nameservers to DigitalOcean. | DO then issues the TLS certificates and points the bare domain (`example.com`) at the app automatically. Porkbun ALIAS records also work if you'd rather keep DNS there. |

## Session/code protocol (phone side)

1. When a recording session starts, the phone generates, **using a cryptographically
   secure RNG** (Android `SecureRandom`, iOS `SecRandomCopyBytes`):
   - `code`: 12 Crockford Base32 characters
   - `writeKey`: 32+ random bytes, hex or base64url encoded
2. `POST /api/sessions` with `{ code, writeKey, device? }` claims the code.
   - `201` means claimed. `409` means the code is already taken (astronomically rare), so generate a new one.
3. Upload readings in batches:
   `POST /api/sessions/:code/telemetry` with header `Authorization: Bearer <writeKey>`.
4. Show the code to the user as `XXXX-XXXX-XXXX`. They type it into the website.

The server stores only a SHA-256 hash of the write key, never the key itself.

Full request/response shapes: [`telemetry-api.md`](telemetry-api.md).

## Open questions (safe to decide later)

- Which metrics the phone actually sends. The schema already handles any of them.
- Data retention. Timescale can drop old data automatically with `add_retention_policy`.
- Whether sessions should "end" explicitly (`ended_at`) or only time out.
- Live-updating view (polling or websockets) vs. load-once.
