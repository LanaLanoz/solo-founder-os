/**
 * Проверка текущей сессии с учётом tokenVersion.
 *
 * NextAuth использует JWT, поэтому просто удалить сессию из БД нельзя.
 * При смене/сбросе пароля мы увеличиваем User.tokenVersion — и все старые
 * токены перестают проходить проверку.
 */
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  tokenVersion: number;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      tokenVersion: true,
    },
  });

  if (!user) return null;

  // Токены, выданные до миграции, не содержат tokenVersion — считаем их версией 0.
  const tokenVersion = Number(session.user.tokenVersion ?? 0);
  if (tokenVersion !== user.tokenVersion) return null;

  return user;
}

export async function requireAdmin(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}
