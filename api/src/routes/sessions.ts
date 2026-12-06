import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { pool } from "../db.js";
import { formatCode, hashWriteKey, normalizeCode, writeKeyMatches } from "../code.js";
import { checkBinaryStl, MAX_MODEL_BYTES, MODEL_AVAILABLE_SQL } from "../models.js";
import { deleteModel, getModel, putModel } from "../storage.js";

const MAX_POINTS_PER_UPLOAD = 1000;
const MAX_POINTS_PER_READ = 10_000;

interface Point {
  time: string;
  metric: string;
  value?: number | null;
  data?: unknown;
}

function badCode(reply: FastifyReply) {
  return reply.code(400).send({ error: "Invalid code. Expected 12 characters like XXXX-XXXX-XXXX." });
}

/** What a route learns about a session once its write key has been accepted. */
interface WritableSession {
  endedAt: Date | null;
}

/**
 * Checks the `Authorization: Bearer <writeKey>` header against the session's stored hash.
 * Used by every route the phone writes to.
 *
 * On failure it sends the 401/403 itself and returns null, so a caller only needs:
 *   const session = await authorizeWrite(req, reply, code);
 *   if (!session) return reply;
 *
 * `code` must already be normalized.
 */
async function authorizeWrite(
  req: FastifyRequest,
  reply: FastifyReply,
  code: string,
): Promise<WritableSession | null> {
  const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
  if (!key) {
    reply.code(401).send({ error: "Missing 'Authorization: Bearer <writeKey>' header." });
    return null;
  }

  const { rows } = await pool.query<{ write_key_hash: string; ended_at: Date | null }>(
    "SELECT write_key_hash, ended_at FROM sessions WHERE code = $1",
    [code],
  );
  // Same response for "no such session" and "wrong key" so codes can't be probed.
  if (!rows[0] || !writeKeyMatches(key, rows[0].write_key_hash)) {
    reply.code(403).send({ error: "Unknown session or wrong write key." });
    return null;
  }
  return { endedAt: rows[0].ended_at };
}

export async function sessionRoutes(app: FastifyInstance) {
  // ── Phone: claim a new session code ───────────────────────────────────────
  app.post<{ Body: { code: string; writeKey: string; device?: Record<string, unknown> } }>(
    "/sessions",
    {
      schema: {
        body: {
          type: "object",
          required: ["code", "writeKey"],
          additionalProperties: false,
          properties: {
            code: { type: "string", maxLength: 32 },
            writeKey: { type: "string", minLength: 32, maxLength: 256 },
            device: { type: "object" },
          },
        },
      },
    },
    async (req, reply) => {
      const code = normalizeCode(req.body.code);
      if (!code) return badCode(reply);

      const { rowCount } = await pool.query(
        `INSERT INTO sessions (code, write_key_hash, device)
         VALUES ($1, $2, $3)
         ON CONFLICT (code) DO NOTHING`,
        [code, hashWriteKey(req.body.writeKey), req.body.device ?? {}],
      );
      if (rowCount === 0) return reply.code(409).send({ error: "Code already in use. Generate a new one." });
      return reply.code(201).send({ code, display: formatCode(code) });
    },
  );

  // ── Phone: upload a batch of readings ─────────────────────────────────────
  app.post<{ Params: { code: string }; Body: { points: Point[] } }>(
    "/sessions/:code/telemetry",
    {
      schema: {
        body: {
          type: "object",
          required: ["points"],
          additionalProperties: false,
          properties: {
            points: {
              type: "array",
              minItems: 1,
              maxItems: MAX_POINTS_PER_UPLOAD,
              items: {
                type: "object",
                required: ["time", "metric"],
                additionalProperties: false,
                properties: {
                  time: { type: "string", format: "date-time" },
                  metric: { type: "string", minLength: 1, maxLength: 64 },
                  value: { type: ["number", "null"] },
                  data: {},
                },
              },
            },
          },
        },
      },
    },
    async (req, reply) => {
      const code = normalizeCode(req.params.code);
      if (!code) return badCode(reply);

      const session = await authorizeWrite(req, reply, code);
      if (!session) return reply;

      const pts = req.body.points;
      await pool.query(
        `INSERT INTO telemetry (time, session_code, metric, value, data)
         SELECT t, $1, m, v, d
         FROM unnest($2::timestamptz[], $3::text[], $4::float8[], $5::jsonb[]) AS u(t, m, v, d)`,
        [
          code,
          pts.map((p) => p.time),
          pts.map((p) => p.metric),
          pts.map((p) => p.value ?? null),
          pts.map((p) => (p.data === undefined ? null : JSON.stringify(p.data))),
        ],
      );
      await pool.query("UPDATE sessions SET last_seen_at = now() WHERE code = $1", [code]);
      return reply.code(202).send({ accepted: pts.length });
    },
  );

  // ── Phone: upload the session's model (D12) ───────────────────────────────
  // Fastify only parses JSON and text by default. This hands raw file bytes to the handler
  // as a Buffer, and applies only to routes in this plugin.
  app.addContentTypeParser("application/octet-stream", { parseAs: "buffer" }, (_req, body, done) =>
    done(null, body),
  );

  app.put<{ Params: { code: string }; Body: Buffer }>(
    "/sessions/:code/model",
    {
      bodyLimit: MAX_MODEL_BYTES, // this route only; everything else keeps the 1 MB server limit
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } }, // a person pressing a button
    },
    async (req, reply) => {
      const code = normalizeCode(req.params.code);
      if (!code) return badCode(reply);

      const session = await authorizeWrite(req, reply, code);
      if (!session) return reply;
      if (session.endedAt) return reply.code(409).send({ error: "This session has ended." });

      if (!Buffer.isBuffer(req.body)) {
        return reply.code(415).send({ error: "Send the STL with Content-Type: application/octet-stream." });
      }
      const stl = checkBinaryStl(req.body);
      if (!stl.ok) return reply.code(400).send({ error: stl.error });

      // Storage first: the database never claims a model that failed to upload.
      await putModel(code, req.body);
      const { rows } = await pool.query<{ model_updated_at: Date }>(
        `UPDATE sessions SET model_updated_at = now(), last_seen_at = now()
         WHERE code = $1 RETURNING model_updated_at`,
        [code],
      );
      return {
        code,
        bytes: req.body.length,
        triangles: stl.triangles,
        modelUpdatedAt: rows[0].model_updated_at,
      };
    },
  );

  // ── Phone: the app is closing (D13) ───────────────────────────────────────
  // Best-effort from the phone; the cleanup task covers apps that never send it.
  // Safe to repeat: deleting a missing model succeeds and ended_at keeps its first value.
  app.post<{ Params: { code: string } }>("/sessions/:code/end", async (req, reply) => {
    const code = normalizeCode(req.params.code);
    if (!code) return badCode(reply);

    const session = await authorizeWrite(req, reply, code);
    if (!session) return reply;

    // Delete unconditionally, so a file left behind by a half-finished upload goes too.
    await deleteModel(code);
    const { rows } = await pool.query<{ ended_at: Date }>(
      `UPDATE sessions SET ended_at = COALESCE(ended_at, now()), model_updated_at = NULL
       WHERE code = $1 RETURNING ended_at`,
      [code],
    );
    return { code, endedAt: rows[0].ended_at };
  });

  // ── Website: session summary ──────────────────────────────────────────────
  app.get<{ Params: { code: string } }>("/sessions/:code", async (req, reply) => {
    const code = normalizeCode(req.params.code);
    if (!code) return badCode(reply);

    // model_updated_at is only reported while the model can actually be downloaded.
    const session = await pool.query(
      `SELECT code, device, created_at, last_seen_at, ended_at,
              CASE WHEN ${MODEL_AVAILABLE_SQL} THEN model_updated_at END AS model_updated_at
       FROM sessions WHERE code = $1`,
      [code],
    );
    if (!session.rows[0]) return reply.code(404).send({ error: "No session with that code." });

    const metrics = await pool.query(
      `SELECT metric, count(*)::int AS count, min(time) AS first, max(time) AS last
       FROM telemetry WHERE session_code = $1
       GROUP BY metric ORDER BY metric`,
      [code],
    );
    const s = session.rows[0];
    return {
      code: s.code,
      display: formatCode(s.code),
      device: s.device,
      createdAt: s.created_at,
      lastSeenAt: s.last_seen_at,
      endedAt: s.ended_at,
      modelUpdatedAt: s.model_updated_at, // null when there is no downloadable model
      metrics: metrics.rows,
    };
  });

  // ── Website: download the session's model (D11) ───────────────────────────
  app.get<{ Params: { code: string } }>("/sessions/:code/model", async (req, reply) => {
    const code = normalizeCode(req.params.code);
    if (!code) return badCode(reply);

    const { rowCount } = await pool.query(
      `SELECT 1 FROM sessions WHERE code = $1 AND ${MODEL_AVAILABLE_SQL}`,
      [code],
    );
    const model = rowCount ? await getModel(code) : null;
    if (!model) return reply.code(404).send({ error: "No model available for this session." });

    reply
      .header("Content-Type", "model/stl")
      .header("Content-Disposition", `attachment; filename="${formatCode(code)}.stl"`)
      .header("Cache-Control", "no-store"); // same URL, new file on every upload
    if (model.size !== undefined) reply.header("Content-Length", model.size);
    return reply.send(model.body); // streamed: the file never sits fully in memory
  });

  app.get<{ Querystring: { activeMinutes: number}}>
  (
    "/sessions",
    {
      schema: 
      {
        querystring: 
        {
          type: "object", 
          properties:
            {
              activeMinutes: { type: "integer", minimum: 1, maximum: 1440, default: 5 },
            },
        },
      },
    },
    async (req, reply) => {
      const {rows} = await pool.query(
        `
        SELECT code, device, created_at, last_seen_at
        FROM sessions
        WHERE last_seen_at > now() - make_interval(mins => $1)
          AND ended_at IS NULL
        ORDER BY last_seen_at DESC
        LIMIT 100
        `,
        [req.query.activeMinutes],
      );
      return {
        sessions: rows.map((s) => ({
          code: s.code,
          display: formatCode(s.code),
          device: s.device,
          createdAt: s.created_at,
          lastSeenAt: s.last_seen_at,
        })),
      };
    }
  )

  // ── Website: readings for one session ─────────────────────────────────────
  app.get<{ Params: { code: string }; Querystring: { metric?: string; from?: string; to?: string } }>(
    "/sessions/:code/telemetry",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            metric: { type: "string", maxLength: 64 },
            from: { type: "string", format: "date-time" },
            to: { type: "string", format: "date-time" },
          },
        },
      },
    },
    async (req, reply) => {
      const code = normalizeCode(req.params.code);
      if (!code) return badCode(reply);
      const { metric, from, to } = req.query;

      const { rows } = await pool.query(
        `SELECT time, metric, value, data FROM telemetry
         WHERE session_code = $1
           AND ($2::text IS NULL OR metric = $2)
           AND ($3::timestamptz IS NULL OR time >= $3)
           AND ($4::timestamptz IS NULL OR time <= $4)
         ORDER BY time ASC
         LIMIT ${MAX_POINTS_PER_READ}`,
        [code, metric ?? null, from ?? null, to ?? null],
      );
      return { points: rows, truncated: rows.length === MAX_POINTS_PER_READ };
    },
  );
}
