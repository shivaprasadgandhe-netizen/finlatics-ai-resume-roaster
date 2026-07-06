# Finlatics AI Resume Roaster

Enterprise-grade AI resume analysis platform built on Next.js 14, PostgreSQL
(with `pgvector`), Prisma, and Claude. Users upload a PDF resume; the app
extracts and chunks the text, embeds it, and lets them ask questions about it
in a chat interface backed by retrieval-augmented generation (RAG).

[![CI](https://github.com/finlatics/finlaticswebdev_project3/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Contents

- [Features](#features)
- [Architecture](#architecture) — see also [ARCHITECTURE.md](ARCHITECTURE.md)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Database](#database)
- [Deployment](#deployment) — see also [DEPLOYMENT.md](DEPLOYMENT.md)
- [Security](#security)
- [Project History](#project-history)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Authentication** — email/password (bcrypt + account lockout) and Google
  OAuth via NextAuth, with JWT sessions and role-based access (`user`,
  `analyst`, `admin`).
- **Document ingestion** — PDF upload with MIME/size/magic-byte validation,
  SHA-256 dedup, AES-256-GCM encryption at rest, text extraction, and
  chunking.
- **RAG-powered chat** — OpenAI embeddings for semantic search over document
  chunks, Claude for grounded, cited answers.
- **Enterprise controls** — append-only audit logging, database-backed rate
  limiting, security headers, structured logging (Winston), and an admin
  audit-log viewer.
- **Health check** — `/api/health` for uptime monitoring / load balancer
  probes.

## Architecture

```
Browser
  │
  ├─ NextAuth (credentials / Google) ──────────► Postgres (User, Account, Session)
  │
  ├─ POST /api/documents/upload ───► pdf-parse ─► chunk ─► OpenAI embeddings ─► Postgres
  │
  └─ POST /api/documents/query ───► pgvector similarity search ─► Claude (RAG) ─► cited answer
```

Full details, including data model and request-flow diagrams, are in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Tech Stack

| Layer          | Choice                                             |
|----------------|-----------------------------------------------------|
| Framework      | Next.js 14 (App Router)                             |
| Language       | TypeScript                                          |
| Database       | PostgreSQL + `pgvector`, via Prisma ORM              |
| Auth           | NextAuth v4 (`@next-auth/prisma-adapter`)           |
| AI — reasoning | Anthropic Claude (`@anthropic-ai/sdk`)              |
| AI — embeddings| OpenAI `text-embedding-3-small`                     |
| Styling        | Tailwind CSS                                        |
| Logging        | Winston + database audit/system log tables          |

## Getting Started

### Prerequisites
- Node.js ≥ 18.18
- A PostgreSQL 14+ database with the `pgvector` extension available
- An Anthropic API key and an OpenAI API key

### Install

```bash
npm install          # also runs `prisma generate` via postinstall
cp .env.example .env # then fill in the values — see Configuration below
```

### Database

```bash
npm run db:migrate:dev   # applies prisma/migrations and creates the pgvector extension
npm run db:seed          # optional: creates an admin@finlatics.local account
```

### Run

```bash
npm run dev
```

Visit `http://localhost:3000` (it redirects to `/dashboard`, which requires
sign-in).

## Configuration

All environment variables are documented in [`.env.example`](.env.example).
At minimum you must set: `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`,
`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `ENCRYPTION_KEY`.

Generate strong secrets with:
```bash
openssl rand -base64 32   # NEXTAUTH_SECRET
openssl rand -hex 32      # ENCRYPTION_KEY
```

## Database

Schema lives in [`prisma/schema.prisma`](prisma/schema.prisma); the initial
SQL migration is in `prisma/migrations/init/migration.sql` and includes
`CREATE EXTENSION IF NOT EXISTS "vector"`. If your hosting provider disallows
`CREATE EXTENSION` from an app-level connection (some managed Postgres
services do), enable `pgvector` manually via the provider's dashboard/CLI
before running migrations.

## Deployment

Two supported paths — see [DEPLOYMENT.md](DEPLOYMENT.md) for full detail:

1. **Vercel** — fastest to set up; requires switching document storage from
   local disk to object storage (S3/R2/Vercel Blob) first, since serverless
   functions don't have a persistent filesystem. See the note in
   DEPLOYMENT.md.
2. **Docker / self-hosted** — `docker compose up --build`, using the included
   `Dockerfile` and `docker-compose.yml`. Local disk storage works out of the
   box here via the `uploads_data` volume.

## Security

See [SECURITY.md](SECURITY.md) for the vulnerability reporting process and a
full rundown of the controls already in place (encryption, rate limiting,
audit logging, account lockout, security headers) plus known limitations.

## Project History

See [HISTORY.md](HISTORY.md) for the project's background and
[CHANGELOG.md](CHANGELOG.md) for a version-by-version log of changes,
including the deployment-blocking fixes applied in this audit.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
