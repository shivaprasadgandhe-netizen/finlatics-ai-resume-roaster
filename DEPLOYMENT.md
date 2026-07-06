# Deployment Guide

This project supports two deployment paths. Pick one based on your
infrastructure preferences.

---

## Option A — Vercel (serverless)

### 1. Provision PostgreSQL with `pgvector`
Use a managed provider that supports the `pgvector` extension (e.g. Neon,
Supabase, or a self-managed instance). Enable the extension:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### 2. ⚠️ Required change before going live: object storage
`app/api/documents/upload/route.ts` and
`app/api/documents/[id]/delete/route.ts` currently read/write encrypted
documents to the local filesystem (`./uploads`). **Vercel's serverless
functions have an ephemeral, read-only-outside-`/tmp` filesystem** — anything
written there disappears after the invocation ends, and concurrent
invocations don't share disk. Before deploying to Vercel:

- Replace the `fs.promises.writeFile` / `fs.promises.unlink` calls with an
  S3-compatible SDK (AWS S3, Cloudflare R2, or Vercel Blob). The `Document`
  model already stores a `storageKey` string — just point it at your bucket
  key instead of a local path.
- This is a small, contained change (two files) — see
  [ARCHITECTURE.md](ARCHITECTURE.md#known-architectural-trade-offs) for the
  exact spots.

If you deploy without this change, uploads will appear to succeed but
document retrieval/query will intermittently fail once traffic is served by
a different serverless instance (or the same instance is recycled).

### 3. Configure environment variables
In the Vercel dashboard, add every variable listed in `.env.example`
(`DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `ANTHROPIC_API_KEY`,
`OPENAI_API_KEY`, `ENCRYPTION_KEY`, and optionally `GOOGLE_ID`/
`GOOGLE_SECRET`, `CLAUDE_MODEL`). These are also declared in `vercel.json`
under `env` so Vercel will prompt for them on import.

### 4. Deploy
```bash
npm i -g vercel
vercel link
vercel env pull .env.local   # optional, to test the same values locally
vercel --prod
```
`vercel.json` already wires `installCommand`/`buildCommand` correctly.
`npm install` triggers `postinstall` → `prisma generate` automatically, and
`next build` runs afterward.

### 5. Run the initial migration
Vercel doesn't run migrations for you. From your machine (with `DATABASE_URL`
pointed at production):
```bash
npm run db:migrate     # prisma migrate deploy
npm run db:seed        # optional — creates an initial admin account
```

---

## Option B — Docker / self-hosted (recommended if you want local-disk storage as-is)

This path works with the codebase **unchanged** — no storage migration
required, since the container has a persistent volume.

```bash
cp .env.example .env   # fill in real secrets
docker compose up --build
```

This starts:
- `db` — Postgres with `pgvector` pre-installed (`ankane/pgvector` image)
- `app` — the Next.js app, built via the multi-stage `Dockerfile`
  (`output: 'standalone'` in `next.config.js` keeps the image small)

Run migrations once the containers are healthy:
```bash
docker compose exec app npx prisma migrate deploy
docker compose exec app npm run db:seed   # optional
```

The app is then available at `http://localhost:3000`. Put a reverse proxy
(nginx, Caddy, Traefik) in front for TLS termination in production, and
mount `uploads_data` to durable storage (e.g. an EBS/Persistent Disk volume,
not ephemeral container storage) if you're running on a container platform
like ECS/Cloud Run rather than a single VM.

---

## Post-Deployment Checklist

- [ ] `GET /api/health` returns `{"status":"healthy", "database":"connected"}`
- [ ] `NEXTAUTH_URL` exactly matches the public URL (including scheme)
- [ ] Google OAuth redirect URI registered as
      `${NEXTAUTH_URL}/api/auth/callback/google` (if using Google sign-in)
- [ ] `ENCRYPTION_KEY` and `NEXTAUTH_SECRET` are unique per environment and
      stored in a secrets manager, not committed anywhere
- [ ] First admin login password changed immediately if you ran `db:seed`
- [ ] CI (`.github/workflows/ci.yml`) is green on `main`
- [ ] Backups configured for the Postgres database (documents' extracted
      text and embeddings live there, not just in object storage)

## Troubleshooting: "Can't create an account" / registration fails

In order of likelihood, check these:

1. **Migrations haven't been run.** Registration writes to the `User` table;
   if it doesn't exist yet you'll get a 500. Run:
   ```bash
   npm run db:migrate:dev   # or: npm run db:migrate  in production
   ```
   Confirm with `GET /api/health` — it must report `"database":"connected"`.

2. **`DATABASE_URL` is wrong or Postgres isn't reachable.** Same symptom as
   above. Test the connection string directly with `psql "$DATABASE_URL"`.

3. **Native module build failures (fixed as of v1.1.2).** Earlier versions
   of this project depended on `bcrypt`, a native C++ addon that must
   compile during `npm install`. On machines without build tools (common on
   Windows without "Desktop development with C++", and on some serverless/CI
   images) the compiled binary is missing or mismatched, and any call to
   `encryption.hashPassword()` throws at runtime — registration fails with a
   generic 500 and nothing obviously wrong in `npm install` output. **This
   project now uses `bcryptjs`, a pure-JS implementation with the same API,
   specifically to eliminate this failure mode.** If you're on an older copy
   of this codebase, either upgrade or replace `bcrypt` with `bcryptjs` in
   `lib/auth.ts`, `lib/encryption.ts`, and `prisma/seed.ts`.

4. **The email already exists.** You'll get `"User already exists"` — sign
   in instead, or check the `User` table for a stale row from a previous
   partially-failed attempt.

5. **See the real error.** Registration failures now include a `detail`
   field in the JSON response when `NODE_ENV !== "production"`
   (`app/api/auth/register/route.ts`), and are always logged server-side via
   `logger.error` (check your terminal / `logs/error.log` / your log
   aggregator). Don't guess — read the actual message first.

