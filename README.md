# Aldebaran Studios Web Page

Pitch site for our project, plus a telemetry viewer: phones upload readings and anyone with a
session code can view them at `/telemetry/<code>`.

| Folder | What |
|--------|------|
| `web/` | Vite + React + TypeScript site (pitch page and telemetry viewer) |
| `api/` | Node + Fastify API that the phones and the site talk to |
| `db/schema.sql` | Tiger Data (TimescaleDB) tables |
| `.do/app.yaml` | DigitalOcean App Platform deploy spec |
| `docs/ARCHITECTURE.md` | **Foundational decisions. Read this first.** |
| `docs/BUILD-GUIDE.md` | Step-by-step order for building the site yourself (on the `learn/build-it-yourself` branch) |
| `docs/telemetry-api.md` | API contract for the phone app |

Pitch copy is in [`web/src/site.ts`](web/src/site.ts).

## 1. One-time setup: Tiger Data

1. Create a free service at <https://console.cloud.timescale.com>.
2. Copy its connection string (service → **Connect**).
3. `cp api/.env.example api/.env` and paste it in as `DATABASE_URL`.
4. Create the tables:
   ```sh
   cd api && npm install && npm run db:migrate
   ```

## 2. Run locally

Use two terminals:

```sh
cd api && npm run dev     # http://localhost:3000/api/health
```
```sh
cd web && npm install && npm run dev   # http://localhost:5173 (proxies /api to :3000)
```

Create demo data (with the API running): `cd api && npm run db:seed`. It prints a code you can
enter at <http://localhost:5173/telemetry>.

## 3. Deploy to DigitalOcean

1. Push to GitHub (`main`).
2. DigitalOcean → **Apps → Create App** → choose this repo, then replace the generated spec with
   [`.do/app.yaml`](.do/app.yaml). Or use the CLI: `doctl apps create --spec .do/app.yaml`.
3. In the app's settings, set `DATABASE_URL` on the `api` component as an encrypted value.
4. In Tiger Data, if you restrict IPs, allow DigitalOcean's outbound addresses (or leave it open; the connection is still TLS and password-protected).

Every push to `main` redeploys.

## 4. Domain (Porkbun)

Recommended: let DigitalOcean manage DNS.

1. DigitalOcean → **Networking → Domains** → add `yourdomain.com`.
2. Porkbun → domain → **Authoritative Nameservers** → set to
   `ns1.digitalocean.com`, `ns2.digitalocean.com`, `ns3.digitalocean.com`.
3. Uncomment the `domains:` block in `.do/app.yaml` with your domain and redeploy.
   DO creates the records and HTTPS certificates. Propagation can take up to 24–48 h.

Alternative (keep DNS at Porkbun): add the domain in the App's settings. DO shows the target
hostname; create an `ALIAS` record for `@` and a `CNAME` for `www` pointing at it in Porkbun.
