import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { pool } from "./db.js";
import { startModelCleanup } from "./models.js";
import { sessionRoutes } from "./routes/sessions.js";

const app = Fastify({
  logger: true,
  trustProxy: true, // DigitalOcean App Platform sits behind a proxy
  bodyLimit: 1024 * 1024,
});

await app.register(rateLimit, { max: 300, timeWindow: "1 minute" });

// Never leak internal details (DB hostnames, stack traces) to clients.
app.setErrorHandler((err, req, reply) => {
  const status = (err as { statusCode?: number }).statusCode ?? 500;
  if (status >= 500) {
    req.log.error(err);
    return reply.code(500).send({ error: "Internal server error." });
  }
  return reply.code(status).send({ error: (err as Error).message });
});

// All routes live under /api. The DO app spec keeps this prefix (preserve_path_prefix).
await app.register(
  async (api) => {
    api.get("/health", async () => {
      await pool.query("SELECT 1");
      return { ok: true };
    });
    await api.register(sessionRoutes);
  },
  { prefix: "/api" },
);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "0.0.0.0" });

// Deletes models from ended or quiet sessions every minute (docs/ARCHITECTURE.md D13).
const stopModelCleanup = startModelCleanup(app.log);

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    stopModelCleanup();
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
