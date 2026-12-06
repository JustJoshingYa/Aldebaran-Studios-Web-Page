// The four API endpoints. See docs/telemetry-api.md for the exact contract and
// docs/BUILD-GUIDE.md: build the two POST routes first (step 5), then the GETs (step 6).
//
// Each route below is registered but answers 501 Not Implemented until you fill it in.
// server.ts mounts this file under /api, so "/sessions" here is "/api/sessions" from outside.
import type { FastifyInstance, FastifyReply } from "fastify";
import { pool } from "../db.js";
import { formatCode, hashWriteKey, normalizeCode, writeKeyMatches } from "../code.js";

// Remove this line once you use them.
void [pool, formatCode, hashWriteKey, normalizeCode, writeKeyMatches];

function notYet(reply: FastifyReply, what: string) {
  return reply.code(501).send({ error: `Not implemented yet: ${what}` });
}

export async function sessionRoutes(app: FastifyInstance) {
  // ── Website: session summary ─────────────────────────────────────────
  // GET /api/sessions/:code
  // - normalizeCode(req.params.code); if null, reply 400
  // - SELECT the row from `sessions`; if none, reply 404
  // - also SELECT metric, count(*), min(time), max(time) FROM telemetry ... GROUP BY metric
  // - return { code, display, device, createdAt, lastSeenAt, metrics }
  // Always pass values as $1, $2 parameters, never by building SQL strings (SQL injection).
  app.get<{ Params: { code: string } }>("/sessions/:code", async (req, reply) => {
    // TODO(step 6)
    void req;
    return notYet(reply, "GET /sessions/:code");
  });

  // ── Website: readings for one session ───────────────────────────────
  // GET /api/sessions/:code/telemetry?metric=&from=&to=
  // - optional filters; return { points: [...], truncated: boolean }
  // - ORDER BY time and LIMIT the rows so one huge session can't overload the server
  app.get<{ Params: { code: string }; Querystring: { metric?: string; from?: string; to?: string } }>(
    "/sessions/:code/telemetry",
    async (req, reply) => {
      // TODO(step 6)
      void req;
      return notYet(reply, "GET /sessions/:code/telemetry");
    },
  );

  // ── Phone: claim a new session code ─────────────────────────────────
  // POST /api/sessions   body: { code, writeKey, device? }
  // - validate the body with a Fastify JSON schema (see https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)
  // - INSERT INTO sessions ... ON CONFLICT (code) DO NOTHING
  // - rowCount 0 means the code was taken: reply 409; otherwise 201 { code, display }
  // - store hashWriteKey(writeKey), never the key itself
  app.post<{ Body: { code: string; writeKey: string; device?: Record<string, unknown> } }>(
    "/sessions",
    async (req, reply) => {
      // TODO(step 5)
      void req;
      return notYet(reply, "POST /sessions");
    },
  );

  // ── Phone: upload a batch of readings ───────────────────────────────
  // POST /api/sessions/:code/telemetry   header: Authorization: Bearer <writeKey>
  // body: { points: [{ time, metric, value?, data? }, ...] }   (max 1000 points)
  // - 401 if the header is missing
  // - look up write_key_hash; 403 if no session OR writeKeyMatches is false
  //   (same answer for both, so nobody can probe which codes exist)
  // - insert every point. One query for all points is much faster than one per point:
  //   look up Postgres unnest() with arrays.
  // - update sessions.last_seen_at; reply 202 { accepted: n }
  app.post<{ Params: { code: string }; Body: { points: unknown[] } }>(
    "/sessions/:code/telemetry",
    async (req, reply) => {
      // TODO(step 5)
      void req;
      return notYet(reply, "POST /sessions/:code/telemetry");
    },
  );
}
