# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.1.x   | :white_check_mark: |
| 1.0.x   | :x: (upgrade path only) |
| < 1.0   | :x:                 |

Only the latest minor release on the `main` branch receives security patches.
Please upgrade before reporting an issue against an older version.

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, email **security@finlatics.com** with:

- A description of the vulnerability and its potential impact
- Steps to reproduce, including any proof-of-concept code
- The affected version/commit
- Your assessment of severity (we use CVSS 3.1 as a reference)

You will receive an acknowledgment within **2 business days**. We aim to
provide a remediation timeline within **7 business days** of confirming the
issue. We ask that you give us a reasonable period to fix the issue before
any public disclosure ("coordinated disclosure").

We do not currently operate a paid bug bounty program, but we will credit
reporters (with permission) in the release notes.

## Security Controls Already Built Into This Project

This is a summary for reviewers and auditors — not an exhaustive spec.

### Authentication & Session Management
- Credentials are hashed with `bcrypt` (12 salt rounds, see
  `lib/encryption.ts` / `middleware/security.ts`).
- Account lockout after 5 failed login attempts for 30 minutes
  (`lib/auth.ts`, `constants.SECURITY`).
- JWT-based sessions via NextAuth, 24-hour expiry with 1-hour rolling
  refresh.
- Optional Google OAuth with `allowDangerousEmailAccountLinking` disabled.

### Data Protection
- Uploaded documents are encrypted at rest using AES-256-GCM before being
  written to disk (`lib/encryption.ts`).
- SHA-256 content hashing prevents duplicate uploads and can be used for
  integrity verification.
- API keys are never stored in plaintext — only a SHA-256 hash is persisted
  (`middleware/security.ts::validateApiKey`).

### Transport & HTTP Hardening
- Global security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`,
  `Strict-Transport-Security`) are applied both at the Next.js config level
  (`next.config.js`) and per-response (`middleware/security.ts`).
- `poweredByHeader` disabled to avoid leaking framework/version fingerprints.

### Abuse Prevention
- Database-backed rate limiting per user/API key/IP
  (`middleware/rateLimiter.ts`), configurable via `RATE_LIMIT_WINDOW` and
  `RATE_LIMIT_REQUESTS`.
- Basic anomaly detection (`detectSuspiciousActivity`) flags accounts with
  an unusually high request volume in a short window.
- File upload validation: MIME type allow-list (PDF only), 50MB size cap,
  and a magic-byte (`%PDF-`) check to reject spoofed content types.

### Auditability
- Every authentication event, document action, profile change, and
  security event is written to an append-only `AuditLog` table with actor,
  IP, user agent, and before/after state where applicable
  (`lib/logger.ts::logAudit`).
- A separate `SystemLog` table captures operational/system-level events.
- Audit logs are queryable only by users with the `admin` role
  (`app/api/admin/audit-logs/route.ts`).

### Known Limitations / Roadmap
These are intentionally called out rather than hidden:

- **File storage is local disk, not object storage.** On serverless hosts
  (e.g. Vercel) the local filesystem is ephemeral and **not** suitable for
  production use as-is — see [DEPLOYMENT.md](DEPLOYMENT.md) for the required
  change (S3/R2/Blob storage) before going live on serverless infrastructure.
  Docker/VM deployments with a persistent volume are unaffected.
- Two-factor authentication fields exist in the data model
  (`twoFactorEnabled`, `twoFactorSecret`) but the enrollment/verification flow
  is not yet implemented.
- `DataEncryptionKey` (per-user key rotation) is modeled but not yet wired
  into the encryption flow — all documents currently share the single
  `ENCRYPTION_KEY` environment secret.
- No automated dependency vulnerability scanning was configured prior to
  this audit; `.github/workflows/ci.yml` now runs `npm audit --audit-level=high`
  as a baseline. Consider adding Dependabot or Snyk for continuous coverage.

## Responsible Use

This application processes personal data (resumes, contact details). If you
deploy it, you are responsible for compliance with applicable data
protection law (e.g. GDPR, CCPA) in your jurisdiction, including data
retention, deletion, and breach notification obligations.
