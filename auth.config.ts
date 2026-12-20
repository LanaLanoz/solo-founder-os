import type { NextAuthConfig } from "next-auth";

/**
 * Конфиг NextAuth без Node.js-зависимостей (Prisma, node:crypto).
 * Используется в middleware, который работает в Edge runtime.
 * Провайдер Credentials и работа с БД добавляются в auth.ts.
 */
export const authConfig = {
  providers: [],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  // Явно доверяем хосту (localhost). Без этого в NextAuth v5 возможны
  // проблемы с определением secure-cookie на HTTP и петли редиректов.
  trustHost: true,
} satisfies NextAuthConfig;
