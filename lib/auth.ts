import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { logger } from "@/lib/logger";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60,
    updateAge: 60 * 60,
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  },
  callbacks: {
    async signIn({ user, account, credentials }) {
      if (account?.type === "credentials") {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email! },
        });

        if (!dbUser) {
          logger.warn("Login attempt for non-existent user", {
            email: user.email,
          });
          return false;
        }

        if (dbUser.deletedAt) {
          logger.warn("Login attempt for deleted account", {
            email: user.email,
          });
          return false;
        }

        if (dbUser.lockedUntil && dbUser.lockedUntil > new Date()) {
          logger.warn("Login attempt for locked account", {
            email: user.email,
          });
          return false;
        }

        await prisma.user.update({
          where: { id: dbUser.id },
          data: {
            lastLogin: new Date(),
            loginAttempts: 0,
            lockedUntil: null,
          },
        });

        await logger.logAudit(dbUser.id, "AUTH_LOGIN", "user", dbUser.id, "success");
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role || "user";
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as any).role = token.role;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      else if (new URL(url).origin === baseUrl) return url;
      return baseUrl + "/dashboard";
    },
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const parsed = credentialsSchema.safeParse(credentials);

        if (!parsed.success) {
          logger.warn("Invalid credentials format", { email: credentials?.email });
          return null;
        }

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.password) {
          logger.warn("User not found", { email });
          return null;
        }

        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
          const attempts = (user.loginAttempts || 0) + 1;
          const locked = attempts >= 5;

          await prisma.user.update({
            where: { id: user.id },
            data: {
              loginAttempts: attempts,
              lockedUntil: locked ? new Date(Date.now() + 30 * 60 * 1000) : null,
            },
          });

          logger.warn("Invalid password", {
            email,
            attempts,
            locked,
          });

          return null;
        }

        if (user.emailVerified === null) {
          logger.warn("Email not verified", { email });
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatar,
        };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_ID || "",
      clientSecret: process.env.GOOGLE_SECRET || "",
      allowDangerousEmailAccountLinking: false,
    }),
  ],
};
