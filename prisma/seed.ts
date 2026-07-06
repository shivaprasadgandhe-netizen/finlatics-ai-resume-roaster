/**
 * Database seed script.
 *
 * Creates a single admin account for initial access to the platform.
 * Run with: npm run db:seed
 *
 * SECURITY NOTE: The seeded password is only ever used in local/dev/staging
 * environments. Set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in your .env to
 * override the defaults, and always rotate this password immediately after
 * first login in any shared environment.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || "admin@finlatics.local";
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe123!";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Seed skipped: user ${email} already exists.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      name: "Platform Administrator",
      password: hashedPassword,
      role: "admin",
      emailVerified: new Date(),
    },
  });

  console.log(`Seeded admin user: ${user.email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(
      `Default password is "${password}" — change it immediately after first login.`
    );
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
