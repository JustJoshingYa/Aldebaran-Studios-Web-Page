import type { FastifyInstance, FastifyReply } from "fastify";
import { pool } from "../db.js";
import { formatCode, hashWriteKey, normalizeCode, writeKeyMatches } from "../code.js";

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

      const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
      if (!key) return reply.code(401).send({ error: "Missing 'Authorization: Bearer <writeKey>' header." });

      const { rows } = await pool.query<{ write_key_hash: string }>(
        "SELECT write_key_hash FROM sessions WHERE code = $1",
        [code],
      );
      // Same response for "no such session" and "wrong key" so codes can't be probed.
      if (!rows[0] || !writeKeyMatches(key, rows[0].write_key_hash)) {
        return reply.code(403).send({ error: "Unknown session or wrong write key." });
      }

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

  // ── Website: session summary ──────────────────────────────────────────────
  app.get<{ Params: { code: string } }>("/sessions/:code", async (req, reply) => {
    const code = normalizeCode(req.params.code);
    if (!code) return badCode(reply);

    const session = await pool.query(
      "SELECT code, device, created_at, last_seen_at FROM sessions WHERE code = $1",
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
      metrics: metrics.rows,
    };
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
        ORDER BY last_seen_at DESC,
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
