import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { authConfig } from "@/auth.config";
import { consumeRateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().optional().default(""),
});

/** 5 неудачных попыток входа на email за 15 минут. */
const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email и пароль",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Пароль", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const password = parsed.data.password || "";

        // Защита от подбора пароля. Ключ — email, а не IP:
        // так лимит работает и за прокси, и не блокирует всю сеть.
        const rateKey = `login:${email}`;
        if (!consumeRateLimit(rateKey, LOGIN_LIMIT, LOGIN_WINDOW_MS).allowed) {
          return null;
        }

        // Dev-only passwordless вход: только в development и только при явном флаге.
        // В production этот режим выключен всегда, даже если DEV_PASSWORDLESS=true.
        if (!password) {
          const devPasswordless =
            process.env.NODE_ENV !== "production" &&
            process.env.DEV_PASSWORDLESS === "true";
          if (!devPasswordless) return null;

          const user = await prisma.user.upsert({
            where: { email },
            update: {},
            create: { email, name: "Admin", password: null },
          });
          resetRateLimit(rateKey);
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            role: user.role,
            tokenVersion: user.tokenVersion,
          };
        }

        if (password.length < 6) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.password) return null;

        const ok = verifyPassword(password, user.password);
        if (!ok) return null;

        resetRateLimit(rateKey);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          tokenVersion: user.tokenVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "USER";
        token.tokenVersion = user.tokenVersion ?? 0;
      }

      // Обновление данных в личном кабинете без перелогина.
      if (trigger === "update" && session && typeof session === "object") {
        if ("name" in session && typeof session.name === "string") {
          token.name = session.name;
        }
        if ("email" in session && typeof session.email === "string") {
          token.email = session.email;
        }
        if ("tokenVersion" in session && typeof session.tokenVersion === "number") {
          token.tokenVersion = session.tokenVersion;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") session.user.id = token.id;
        if (typeof token.name === "string") session.user.name = token.name;
        if (typeof token.email === "string") session.user.email = token.email;
        session.user.role = typeof token.role === "string" ? token.role : "USER";
        session.user.tokenVersion =
          typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      }
      return session;
    },
  },
});
