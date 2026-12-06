// STL model rules shared by the routes and the cleanup task. See docs/ARCHITECTURE.md (D11-D13).
import type { FastifyBaseLogger } from "fastify";
import { pool } from "./db.js";
import { deleteModel } from "./storage.js";

/** Largest model the upload route accepts. */
export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

/** How long after a session's last activity its model stays available (D13). */
const MODEL_LIFETIME = "5 minutes";

/**
 * SQL condition (on the `sessions` table) for "this session's model can be downloaded".
 * Kept in SQL so the database clock decides, and the routes and cleanup task agree exactly.
 */
export const MODEL_AVAILABLE_SQL = `(model_updated_at IS NOT NULL
  AND ended_at IS NULL
  AND last_seen_at > now() - interval '${MODEL_LIFETIME}')`;

/** The opposite: a stored model that should now be deleted. */
const MODEL_EXPIRED_SQL = `(model_updated_at IS NOT NULL
  AND (ended_at IS NOT NULL OR last_seen_at <= now() - interval '${MODEL_LIFETIME}'))`;

/**
 * Checks that a buffer is a binary STL: an 80-byte header, a 4-byte triangle count,
 * then exactly 50 bytes per triangle.
 */
export function checkBinaryStl(buf: Buffer): { ok: true; triangles: number } | { ok: false; error: string } {
  if (buf.length >= 84) {
    const triangles = buf.readUInt32LE(80);
    if (triangles > 0 && buf.length === 84 + triangles * 50) return { ok: true, triangles };
  }
  // Checked only after the size test: some binary STLs also start with "solid" in their header.
  if (buf.subarray(0, 5).toString("ascii").toLowerCase() === "solid") {
    return { ok: false, error: "This looks like an ASCII STL. Export a binary STL instead." };
  }
  return { ok: false, error: "Not a valid binary STL file." };
}

/**
 * Every 60 seconds, deletes models whose session has ended or gone quiet (D13).
 * Returns a function that stops the task, for a clean shutdown.
 */
export function startModelCleanup(log: FastifyBaseLogger): () => void {
  let running = false;

  async function sweep() {
    if (running) return; // a slow sweep never overlaps the next one
    running = true;
    try {
      // Mark first, then delete: from this moment the page stops offering these models.
      const { rows } = await pool.query<{ code: string }>(
        `UPDATE sessions SET model_updated_at = NULL WHERE ${MODEL_EXPIRED_SQL} RETURNING code`,
      );
      for (const { code } of rows) {
        try {
          await deleteModel(code);
        } catch (err) {
          log.error({ err, code }, "model cleanup: could not delete file");
        }
      }
      if (rows.length) log.info({ count: rows.length }, "model cleanup: removed expired models");
    } catch (err) {
      log.error({ err }, "model cleanup failed");
    } finally {
      running = false;
    }
  }

  void sweep();
  const timer = setInterval(() => void sweep(), 60_000);
  return () => clearInterval(timer);
}
