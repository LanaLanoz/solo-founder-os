"use client";

import { SessionProvider } from "next-auth/react";

/**
 * Провайдер сессии NextAuth для клиентских компонентов
 * (шапка приложения, личный кабинет).
 */
export function AppSessionProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
