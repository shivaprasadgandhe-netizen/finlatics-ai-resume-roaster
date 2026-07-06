# Project History

## Origin

Finlatics AI Resume Roaster ("Project 3 — Enterprise") started as an
internal exercise in building a production-shaped, security-conscious
document-RAG application: upload a PDF, ask it questions, get grounded,
cited answers back. Resumes were chosen as the sample document type because
they're short enough to iterate on quickly but structurally rich enough
(sections, dates, skills, roles) to exercise chunking and citation quality.

## v1.0 — Initial Build (2026-06-01)

The first internal release established the core shape of the system:

- Credential + Google OAuth authentication
- Encrypted PDF upload pipeline with deduplication by content hash
- OpenAI embeddings + naive cosine-similarity retrieval
- Claude-based analysis endpoint with source citations
- Audit logging and rate limiting from day one, reflecting the project's
  "enterprise-grade" goal rather than bolting security on later

At this stage the repository was distributed as a raw GitHub zip export
(hence the `finlaticswebdev_project3-main/` folder name you may see
referenced in older notes) with community-health files and supporting
documents (`docs/Documentation.docx`, `docs/Project_Report.pdf`,
`docs/Project_Tracker.xlsx`) tracked alongside it but not yet merged into a
single deployable root.

## v1.1 — Deployment & Security Audit (2026-07-06)

A full pass was made to take the project from "internally demoable" to
"deployable by a third party without tribal knowledge." This surfaced and
fixed several issues that would have blocked or broken a real deployment:

- A schema/database mismatch (`@@fulltext` on Postgres) that fails
  `prisma generate`
- A missing dependency (`@next-auth/prisma-adapter`) that was imported but
  never declared, and a major-version mismatch between the declared
  `next-auth` version and the API actually used in the code
- Two Prisma models required by the auth adapter (`Account`,
  `VerificationToken`) that didn't exist yet
- A hardcoded, non-existent AI model identifier
- The nested-folder repository layout, flattened so standard "import and
  deploy" flows (Vercel, Docker) work without custom configuration
- Absent `.env.example`, `.gitignore`, README, architecture docs, deployment
  docs, and CI that actually builds the project (previously just a checkout
  step)

See [CHANGELOG.md](CHANGELOG.md) for the itemized list and
[SECURITY.md](SECURITY.md) for the current security posture and known
limitations going forward (notably: local-disk file storage needs to move
to object storage before running on serverless infrastructure — see
[DEPLOYMENT.md](DEPLOYMENT.md)).

## Looking Ahead

Documented but intentionally out of scope for this pass (tracked as future
work rather than silently ignored):

- Two-factor authentication enrollment flow (data model exists; UI/logic
  does not yet)
- Per-user envelope encryption using the modeled `DataEncryptionKey` table
- Native `pgvector` ANN indexing for similarity search at scale
- Object storage migration for document bytes (required for serverless,
  optional for Docker/VM deployments)
