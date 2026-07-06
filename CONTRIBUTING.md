# Contributing to Finlatics AI Resume Roaster

Thanks for your interest in contributing. This document explains how to get
set up locally and how changes flow into the codebase.

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). By
participating you agree to uphold it.

## Getting Started

1. Fork the repository and clone your fork.
2. Copy `.env.example` to `.env` and fill in the required values (see
   [README.md](README.md#configuration) for details on each variable).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start Postgres (with the `pgvector` extension) locally, e.g. via
   `docker compose up db -d`.
5. Run migrations and generate the Prisma client:
   ```bash
   npm run db:migrate:dev
   ```
6. Start the dev server:
   ```bash
   npm run dev
   ```

## Branching & Commits

- Branch from `main` using a descriptive name: `feat/document-export`,
  `fix/rate-limit-window`, `docs/deployment-guide`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) style
  messages where practical (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`).
- Keep commits focused; avoid bundling unrelated changes.

## Before Opening a Pull Request

Run the full local check suite:

```bash
npm run lint
npm run type-check
npm run build
```

All three must pass. CI will re-run them on every push and pull request (see
`.github/workflows/ci.yml`).

## Pull Request Guidelines

- Describe **what** changed and **why**, not just how.
- Link any related issue.
- Include screenshots for UI changes.
- Note any required environment variable or migration changes explicitly —
  reviewers need to know if `npm run db:migrate` must be re-run.
- Security-relevant changes (auth, encryption, rate limiting, audit logging)
  should call that out in the PR description so they get extra review; see
  [SECURITY.md](SECURITY.md).

## Database Changes

This project uses Prisma. If you change `prisma/schema.prisma`:

```bash
npx prisma migrate dev --name <describe_the_change>
```

Commit the generated migration folder under `prisma/migrations/` — never
hand-edit a migration that has already been applied to a shared environment.

## Reporting Bugs / Requesting Features

Open a GitHub issue with:
- Steps to reproduce (for bugs)
- Expected vs. actual behavior
- Environment details (Node version, OS, browser if relevant)

## Reporting Security Issues

Do **not** open a public issue for security vulnerabilities. Follow the
process in [SECURITY.md](SECURITY.md) instead.
