# Architecture

## Overview

This is a single Next.js 14 App Router application. There is no separate
backend service — API routes under `app/api/**` serve as the backend,
talking directly to PostgreSQL via Prisma and to Anthropic/OpenAI over HTTPS.

## Request Flows

### 1. Registration & Login
```
POST /api/auth/register
  → validate input (zod)
  → check for existing user
  → bcrypt.hash(password, 12 rounds)
  → prisma.user.create()
  → audit log: USER_REGISTERED

POST /api/auth/[...nextauth]  (NextAuth CredentialsProvider)
  → zod validate
  → prisma.user.findUnique
  → bcrypt.compare
  → on failure: increment loginAttempts, lock account for 30 min after 5 failures
  → on success: reset loginAttempts, set lastLogin, issue JWT session
  → audit log: AUTH_LOGIN
```

### 2. Document Upload
```
POST /api/documents/upload
  → auth check (getServerSession)
  → rate limit check (per-user identifier)
  → validate MIME type, size (≤50MB), magic bytes (%PDF-)
  → SHA-256 hash → reject if duplicate
  → pdf-parse: extract text + page count
  → AES-256-GCM encrypt raw bytes → write to /uploads/{userId}/{token}-{filename}
  → prisma.document.create (processingStatus = "processing")
  → chunk text (~500 tokens/chunk, 50 token overlap)
  → for each chunk: OpenAI embedding → store DocumentChunk + DocumentEmbedding
  → prisma.document.update (processingStatus = "completed" | "failed")
  → audit log: DOCUMENT_UPLOAD
```

### 3. Document Q&A (RAG)
```
POST /api/documents/query
  → auth + rate limit + ownership check
  → require processingStatus === "completed"
  → embed the user's question (OpenAI)
  → cosine-similarity search over that document's DocumentEmbedding rows (top 5)
  → build a citation-annotated context block
  → Claude (claude-sonnet-5 by default; see CLAUDE_MODEL) generates a grounded answer
  → persist Message with sourceCitations + token usage
  → audit log: DOCUMENT_QUERY
```

> Note: similarity search currently loads all embeddings for a document into
> Node and scores them in JS (`lib/embeddings.ts::searchSimilar`). This is
> fine for typical resume-length documents (dozens of chunks) but does not
> scale to very large corpora. For large-scale use, migrate to a native
> `pgvector` `<->` distance query with an ANN index (ivfflat/hnsw) instead of
> the JS `JSON.parse` + cosine loop.

## Data Model

Key tables (see `prisma/schema.prisma` for full definitions):

- **User** — credentials, role, lockout state, 2FA fields (not yet wired up)
- **Account / Session / VerificationToken** — NextAuth Prisma adapter tables
- **ApiKey** — hashed API keys for programmatic access
- **Document** — one row per uploaded PDF; tracks encryption, hash, status
- **DocumentChunk** — text chunks of a document
- **DocumentEmbedding** — one embedding per chunk (1:1)
- **Chat / Message** — conversation threads per document, with citations
- **AuditLog** — every security-relevant action, actor, and outcome
- **RateLimitRecord** — sliding-window counters per identifier
- **SystemLog** — operational log entries
- **DataEncryptionKey** — modeled for future per-user key rotation (not yet
  used by the encryption flow, which currently uses a single shared
  `ENCRYPTION_KEY`)

## Cross-Cutting Concerns

- **Security headers** are applied twice: statically in `next.config.js` (for
  all responses, including pages) and again per-API-response via
  `middleware/security.ts::securityHeaders` (belt-and-suspenders, harmless
  duplication).
- **Rate limiting** is database-backed rather than in-memory so it works
  correctly across multiple serverless instances.
- **Logging** writes to both Winston (files/console) and Postgres
  (`AuditLog`/`SystemLog`) — the former for operational tailing, the latter
  for durable, queryable compliance records.

## Known Architectural Trade-offs

- **Local filesystem for encrypted document storage.** Simple and fine for a
  single long-running server or container with a persistent volume; breaks
  on stateless serverless platforms (see DEPLOYMENT.md). The recommended
  fix is to swap `fs.promises.writeFile` calls in
  `app/api/documents/upload/route.ts` for an S3-compatible SDK call, storing
  only the `storageKey` in Postgres (already modeled that way, so the
  migration is localized to two files).
- **Single shared encryption key** rather than per-user envelope encryption,
  despite `DataEncryptionKey` existing in the schema for that purpose.
- **JS-side vector search** instead of a native `pgvector` index (see above).
