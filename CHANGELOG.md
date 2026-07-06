# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.3] - 2026-07-06

### Added
- `lib/env.ts`: validates required environment variables (`DATABASE_URL`,
  `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`,
  `ENCRYPTION_KEY`) before the Prisma client is instantiated
  (`lib/prisma.ts`). Previously, a missing `.env` file surfaced as a raw
  Prisma schema validation stack trace ("Environment variable not found:
  DATABASE_URL") from deep inside a query — now it fails immediately at
  first use with a clear, actionable message pointing to `.env.example` and
  README.md.



### Fixed
- **Account creation failing silently:** replaced the native `bcrypt`
  dependency (requires a C++ toolchain to compile during `npm install`; a
  common source of "it installed fine but registration 500s" on Windows
  without build tools, and on some serverless/CI images) with `bcryptjs`, a
  pure-JS implementation with an identical API. Updated `lib/auth.ts`,
  `lib/encryption.ts`, and `prisma/seed.ts` accordingly.
- Registration errors now include a `detail` field outside production
  (`app/api/auth/register/route.ts`) so failures are actually debuggable
  instead of a single opaque "Registration failed" message.

### Removed
- Dropped `helmet`, `cors`, `compression`, `express-rate-limit`, and
  `dotenv` from dependencies — these are Express-specific middleware that
  cannot function inside Next.js App Router route handlers, were never
  imported anywhere in the codebase, and only added install time and
  `npm audit` surface for no benefit. Security headers and rate limiting are
  already implemented natively (`middleware/security.ts`,
  `middleware/rateLimiter.ts`).

### Changed
- Bumped `axios` to `^1.7.4` (patches known CVEs in the 1.6.x line).



### Fixed
- **Runtime error:** `app/layout.tsx` (a Server Component) rendered
  `SessionProvider` from `next-auth/react` directly, throwing `Error: React
  Context is unavailable in Server Components`. React Context providers can
  only run in a Client Component. Added `components/providers.tsx` (marked
  `"use client"`) as an explicit client boundary that wraps `SessionProvider`
  and receives the server-fetched `session` as a plain prop; `layout.tsx` now
  renders `<Providers session={session}>` instead of `SessionProvider`
  directly. All other pages using client hooks (`useSession`, `useState`,
  etc.) were audited and already carry the correct `"use client"` directive.
- Bumped `next` to `^14.2.35` to match the resolved version and clear the
  "Next.js is outdated" build notice.

## [1.1.0] - 2026-07-06

### Fixed
- **Deployment blocker:** removed an invalid MySQL-only `@@fulltext` directive
  from `prisma/schema.prisma` that failed `prisma generate`/`migrate` against
  the project's PostgreSQL datasource.
- **Deployment blocker:** added the missing `Account` and `VerificationToken`
  Prisma models (and matching SQL migration) required by
  `@next-auth/prisma-adapter`; without them, OAuth sign-in and adapter
  session lookups would throw at runtime.
- **Deployment blocker:** `package.json` declared `next-auth@^5.0.0` while
  every file in the codebase used the v4 API (`NextAuthOptions`,
  `getServerSession`). Pinned to `next-auth@^4.24.7` and added the missing
  `@next-auth/prisma-adapter` dependency, which was imported but never
  declared.
- Replaced the non-existent Claude model identifier `claude-opus-4-6` (used
  in `lib/claude-rag.ts` and the query API route) with a real, current model,
  now configurable via the `CLAUDE_MODEL` environment variable.
- Corrected `RateLimitRecord` and `DataEncryptionKey` unique constraints in
  the SQL migration, which had drifted from `schema.prisma` (declared unique
  in the schema but created as plain, non-unique indexes in SQL).
- Restructured the repository so `package.json` lives at the project root
  instead of a nested `*-main/` folder, which is required for zero-config
  deploys on Vercel/Docker.

### Added
- `.env.example` documenting every required and optional environment
  variable.
- `.gitignore` (previously absent — secrets and build output were unprotected).
- `Dockerfile` (multi-stage, Next.js standalone output) and
  `docker-compose.yml` for self-hosted deployment with Postgres + pgvector.
- `prisma/seed.ts` to bootstrap an initial admin account.
- `postinstall` script running `prisma generate` automatically after
  `npm install`, and a `type-check` script.
- `README.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md`, and `HISTORY.md`.
- A working CI pipeline (lint, type-check, build, Prisma schema validation)
  replacing the placeholder checkout-only workflow.

### Changed
- Bumped several dependencies pinned to unpublished or stale version ranges
  (`@anthropic-ai/sdk`, `openai`, `prisma`/`@prisma/client`, `bcrypt`,
  `jsonwebtoken`, `next`) to versions known to exist and interoperate.

## [1.0.0] - 2026-06-01

### Added
- Initial internal release: authentication (credentials + Google OAuth),
  encrypted PDF upload and storage, embeddings-based document search,
  Claude-powered resume analysis and chat, audit logging, rate limiting, and
  role-based admin endpoints.
