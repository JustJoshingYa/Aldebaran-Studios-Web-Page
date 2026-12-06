# Build It Yourself

This branch (`learn/build-it-yourself`) is a stripped-down copy of the working site. The setup
and configuration are kept; the features are yours to write. This guide gives you the order to
work in, what to learn at each step, and how to know when a step is done.

## How this branch works

| Branch | What it is |
|--------|------------|
| `main` | The finished, working site. This is what runs at https://aldebaran.ink. **Leave it alone.** |
| `learn/build-it-yourself` | Your copy. Commit and push here as often as you like. |

**Pushing this branch does not change the live site.** DigitalOcean only deploys `main`.
When your version is finished, you merge it into `main` (step 10), and that deploys it.

**`main` is your answer key.** Try each step yourself first. When you're stuck, look at how
`main` does it:

```powershell
git show main:web/src/pages/Home.tsx
```
```powershell
git diff main -- web/src/pages/Home.tsx
```

The first prints the finished file; the second shows what's different between yours and it.
Reading working code *after* you've struggled with a problem is one of the fastest ways to learn.
Copying it *before* you've tried skips the learning.

## What's kept and what you build

| Kept as is (read these, don't rewrite them) | Stubbed (you build these) |
|---|---|
| `.do/app.yaml`: the DigitalOcean deploy setup | `web/src/site.ts`: pitch content |
| `db/schema.sql`: tables (already live in Tiger Data) | `web/src/pages/Home.tsx`: the pitch page |
| `api/src/server.ts`: Fastify setup, rate limit, errors | `web/src/components/Layout.tsx`: header, nav, footer |
| `api/src/db.ts`: database connection | `web/src/index.css`: styling (colour tokens kept) |
| `api/scripts/*`: migrate, seed, and the `check-code` self-test | `web/src/pages/TelemetryLookup.tsx`: code entry |
| `web/src/main.tsx`: page routes | `web/src/pages/TelemetrySession.tsx`: session view and charts |
| `web/vite.config.ts`, all `package.json`/`tsconfig` files | `web/src/lib/code.ts`, `web/src/lib/api.ts`: browser helpers |
| `docs/ARCHITECTURE.md`, `docs/telemetry-api.md`, `README.md` | `api/src/code.ts`: code and key helpers |
| | `api/src/routes/sessions.ts`: the four API endpoints |

Every stubbed file has `TODO(step N)` comments that match the steps below. Search for
`TODO(step` to find them all.

## ⚠ Before you start: your database

`api/.env` points at the **same Tiger Data database the live site uses**. Anything you create
while testing (including `npm run db:seed`) appears in the real database, and a mistake in your
code could damage real data.

Recommended: create a second, free Tiger Data service just for development, run
`npm run db:migrate` against it, and put *its* connection string in `api/.env`. The live site
keeps using the one stored in DigitalOcean, so the two never mix.

## The tools you're using

You don't need to master these up front. Each step below says which part to read.

| Tool | What it does here | Learn from |
|---|---|---|
| **TypeScript** | JavaScript with types; used for both halves | [TS for JS programmers](https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html) |
| **React** | Builds the pages out of components | [react.dev/learn](https://react.dev/learn), the single best resource on this list |
| **Vite** | Dev server and build tool for the site | [vite.dev/guide](https://vite.dev/guide/) |
| **React Router** | Which component shows for which URL | [reactrouter.com](https://reactrouter.com/start/declarative/routing) ("Declarative" mode) |
| **Fastify** | The API web server | [fastify.dev/docs](https://fastify.dev/docs/latest/Guides/Getting-Started/) |
| **node-postgres (`pg`)** | Runs SQL from the API | [node-postgres.com](https://node-postgres.com/features/queries) |
| **SQL / TimescaleDB** | The database (Tiger Data) | [Postgres tutorial](https://www.postgresql.org/docs/current/tutorial-sql.html) |
| **Recharts** | Charts on the session page | [recharts.org examples](https://recharts.org/en-US/examples) |
| **Git** | Saving and sharing your work | [Git basics](https://git-scm.com/book/en/v2/Git-Basics-Getting-a-Git-Repository) |

## The order to work in

The website comes first because you see results right away, and the pitch page needs no API. Then
the backend, which the telemetry pages need. Then the telemetry pages that join the two together.

```
 0 Setup ─▶ 1 Content ─▶ 2 Layout ─▶ 3 Styling        (pitch site: web only)
                                          │
 4 Code helpers ─▶ 5 Write API ─▶ 6 Read API          (backend: api only)
                                          │
 7 Lookup page ─▶ 8 Session data ─▶ 9 Charts          (joining them)
                                          │
                                     10 Ship it
```

---

### Step 0: Set up and look around

**Goal:** both halves run on your machine, and you know where everything is.

1. Install dependencies (once):
   ```powershell
   cd api; npm install; cd ../web; npm install; cd ..
   ```
2. Run the two halves in two terminals:
   ```powershell
   cd api; npm run dev
   ```
   ```powershell
   cd web; npm run dev
   ```
3. Open http://localhost:5173. You'll see a bare page with the product name.
4. Open http://localhost:3000/api/health. It should show `{"ok":true}`.
5. Read, in this order: `docs/ARCHITECTURE.md`, `db/schema.sql`, `docs/telemetry-api.md`,
   `web/src/main.tsx`, `api/src/server.ts`.

**Learn:** what `npm run dev` does, what a port is, how the browser (5173) reaches the API (3000)
through the proxy in `web/vite.config.ts`.

**Done when:** both URLs work and you could explain the architecture diagram to someone.

---

### Step 1: Pitch page content

**Files:** `web/src/site.ts`, `web/src/pages/Home.tsx`

**Goal:** the home page shows your real problem statement, solution and how-to.

1. Write your real content in `site.ts`: problem, solution, how-to steps.
2. In `Home.tsx`, render each section from `site.ts`.
3. Turn lists into elements with `.map()`. Each item needs a `key`.
4. When the same card markup appears twice, make it a component and pass the items as props.

**Learn (react.dev):** "Your First Component", "Writing Markup with JSX", "Passing Props to a
Component", "Rendering Lists".

**Done when:** all your pitch text appears, and none of it is typed directly into `Home.tsx`.
Vite reloads the page as you save, so watch it change.

---

### Step 2: Layout and navigation

**Files:** `web/src/components/Layout.tsx` (read `main.tsx` alongside it)

**Goal:** a header with your product name and links to Overview and Telemetry, and a footer, on every page.

- `main.tsx` puts every page inside `<Layout>`. `<Outlet />` is where the current page appears.
- Use `<NavLink>` for the links. It switches pages without reloading, and adds `class="active"` to the current one.

**Learn:** React Router's "Routing" and "Navigating" pages; what a single-page app is.

**Done when:** clicking the links switches pages instantly, and a made-up URL like `/nope` shows
the Not Found page inside your layout.

---

### Step 3: Styling

**File:** `web/src/index.css`

**Goal:** the pitch site looks finished on desktop and on a phone.

- The colour tokens (`--bg`, `--accent`, …) are kept. Use `var(--accent)` everywhere instead of
  typing colours, so changing the theme later means editing one place.
- Use Flexbox for the nav bar and Grid for the card layout. The TODO in the file has starters.
- Test narrow screens: in the browser's dev tools (F12), use the device toolbar at about 375px wide.

**Learn:** [MDN Flexbox](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Flexbox),
[MDN Grid](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Grids),
[CSS custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties).

**Done when:** you'd be happy to show the home page to someone, at both widths.

> **Milestone A:** the pitch site is done. Commit and push your branch.

---

### Step 4: Code and key helpers (first backend code)

**File:** `api/src/code.ts`. The `TODO` comments explain each function.

**Goal:** turn typed codes into their canonical form, generate codes and keys, and hash and check keys.

These are pure functions: no database, no web server. That makes them the easiest place to start
writing backend code. A self-check script tests them:

```powershell
cd api; npm run check:code
```

It starts with 14 failures. Work through them until it says **All checks passed.**

**Learn:** regular expressions ([regex101.com](https://regex101.com) is great for experimenting),
Node's `crypto` module, and why secrets are stored hashed (`docs/ARCHITECTURE.md`, D3/D4).

**Done when:** `npm run check:code` passes.

---

### Step 5: Write endpoints (the phone's side of the API)

**File:** `api/src/routes/sessions.ts`, the two `POST` routes

**Goal:** a phone can claim a session code and upload readings.

1. `POST /api/sessions`: validate the body, insert into `sessions`, return 201, or 409 if the code is taken.
2. `POST /api/sessions/:code/telemetry`: check the `Authorization` header, check the write key,
   insert the points, return 202.

**Test:** the seed script acts exactly like a phone. With `npm run dev` running in `api`:

```powershell
cd api; npm run db:seed
```

It prints a code when both routes work, or shows the error your API returned.

**Learn:** HTTP methods and status codes
([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)), Fastify
routes and JSON-schema validation, SQL `INSERT`, query parameters (`$1`) and why they prevent SQL
injection, Postgres `unnest()` for inserting many rows at once.

**Done when:** `npm run db:seed` prints a code. Keep that code for step 6.

---

### Step 6: Read endpoints (the website's side of the API)

**File:** `api/src/routes/sessions.ts`, the two `GET` routes

**Goal:** the API returns a session's details and its readings.

**Test** with the code from step 5 (in PowerShell, write `curl.exe`; plain `curl` means something else there):

```powershell
curl.exe http://localhost:3000/api/sessions/YOURCODE
```
```powershell
curl.exe http://localhost:3000/api/sessions/YOURCODE/telemetry
```

Also try a made-up code (expect 404) and a nonsense one like `abc` (expect 400).

**Learn:** SQL `SELECT`, `WHERE`, `GROUP BY`, `ORDER BY`, `LIMIT`; returning JSON from Fastify.

**Done when:** both URLs return the JSON shapes described in `docs/telemetry-api.md` and in the
types in `web/src/lib/api.ts`.

> **Milestone B:** the backend is done. Commit and push.

---

### Step 7: Code lookup page

**Files:** `web/src/lib/code.ts` (copy your step 4 logic), `web/src/pages/TelemetryLookup.tsx`

**Goal:** a visitor types a code, sees a clear message if it's malformed, and otherwise goes to `/telemetry/<code>`.

**Learn (react.dev):** "State: A Component's Memory", "Responding to Events", "Reacting to Input with State".
In React Router: `useNavigate`.

**Done when:** `k7qf-9xm2-pr4d` takes you to `/telemetry/K7QF9XM2PR4D`, and `abc` shows an error.

---

### Step 8: Load and show a session

**Files:** `web/src/lib/api.ts`, `web/src/pages/TelemetrySession.tsx`

**Goal:** the session page fetches from your API and shows the device info and times, with proper
loading, "not found" and error states.

**Learn (react.dev):** "Synchronizing with Effects" (`useEffect`), plus `fetch` and `async`/`await`
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)).
Think about what the page shows while loading, and what happens if the person changes the URL mid-load.

**Done when:** your seeded code shows its device info, a made-up code says "not found", and
stopping the API shows an error rather than a blank page.

---

### Step 9: Charts and events

**File:** `web/src/pages/TelemetrySession.tsx`

**Goal:** one line chart per metric, and a table of events (points whose `value` is `null`).

- Group the points by `metric` first (`useMemo` keeps this from re-running every render).
- Start from a Recharts example and change one thing at a time.
- `main.tsx` already lazy-loads this page, so the big chart library only downloads when someone opens a session.

**Done when:** the seeded session shows battery, temperature and signal charts plus one
`app_open` event, and the page is readable on a phone.

> **Milestone C:** feature complete.

---

### Step 10: Ship it

1. Check everything builds cleanly (DigitalOcean runs these same build commands):
   ```powershell
   cd web; npm run build; npm run lint; cd ../api; npm run build; npm run check:code
   ```
2. Push your branch, then on GitHub open a **pull request** from `learn/build-it-yourself` into
   `main`. Read through the diff; it's a good review of everything you built.
3. Merge it. DigitalOcean deploys automatically. Watch the app's **Activity** tab.
4. Check the live site: https://aldebaran.ink, `/api/health`, and a real code on `/telemetry`.
   If something's wrong, DigitalOcean can roll back to the previous deployment from the
   Activity tab while you fix it.

---

## Ideas once you're done

- A live view that refreshes the charts every 30 seconds while a session is active.
- A time-range picker using the API's `from` and `to` parameters.
- Session end times (`ended_at`), and a data-retention policy in Timescale.
- Using Timescale's `time_bucket()` to average long sessions into fewer chart points.
- Automated tests ([Vitest](https://vitest.dev) fits Vite well).

## When you're stuck

| Symptom | Likely cause |
|---|---|
| Site shows "Failed to fetch" or a 502 for `/api/...` | The API isn't running; start `npm run dev` in `api`. |
| API crashes on start: `DATABASE_URL is not set` | `api/.env` is missing or empty. |
| Error `relation "sessions" does not exist` | The tables aren't created in this database: `npm run db:migrate`. |
| Red squiggles saying something is "declared but never read" | The project forbids unused variables. Use it or delete it. |
| Error `TODO: someFunction` | You've reached a stub you haven't written yet. |
| Changed `.env` but nothing happened | Restart `npm run dev`; it only reads `.env` at startup. |
