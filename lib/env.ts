/**
 * Validates required environment variables at startup and fails fast with a
 * clear, actionable message — instead of letting Prisma (or any other lib)
 * throw a confusing low-level error deep in a request handler.
 *
 * Imported once from lib/prisma.ts, which every API route touches, so this
 * runs on first use in any environment (dev, CI, production).
 */

const REQUIRED_ENV_VARS = [
  "DATABASE_URL",
  "NEXTAUTH_URL",
  "NEXTAUTH_SECRET",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "ENCRYPTION_KEY",
] as const;

let validated = false;

export function assertRequiredEnvVars() {
  if (validated) return; // only check once per process
  validated = true;

  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    const message = [
      "",
      "=".repeat(70),
      "MISSING ENVIRONMENT VARIABLES",
      "=".repeat(70),
      `The following required variable(s) are not set: ${missing.join(", ")}`,
      "",
      "Fix:",
      "  1. Copy the template:      cp .env.example .env",
      "  2. Fill in real values for each variable listed there.",
      "  3. Fully restart the dev server (Next.js only reads .env at",
      "     process startup — editing it while `next dev` is running",
      "     will not take effect).",
      "",
      "See README.md#configuration and .env.example for details on each",
      "variable.",
      "=".repeat(70),
      "",
    ].join("\n");

    // Log loudly to the server console...
    // eslint-disable-next-line no-console
    console.error(message);
    // ...and throw so nothing proceeds with a half-configured environment.
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. See server logs / README.md#configuration for how to fix this.`
    );
  }
}
