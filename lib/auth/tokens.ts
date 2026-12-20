/**
 * Одноразовые токены для действий аккаунта:
 * восстановление пароля и подтверждение смены email.
 *
 * В БД хранится только SHA-256-хеш. Сырой токен уходит пользователю
 * (в письме или dev-ссылкой) и больше не сохраняется.
 */
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";

export type ActionPurpose = "password-reset" | "email-change";

/** Время жизни токена: 1 час для обоих сценариев. */
const TOKEN_TTL_MS = 60 * 60 * 1000;

export function hashActionToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function createActionToken(input: {
  userId: string;
  purpose: ActionPurpose;
  newEmail?: string;
}): Promise<string> {
  const raw = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

  // Заодно чистим просроченные токены, чтобы таблица не разрасталась.
  await prisma.actionToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });

  await prisma.actionToken.create({
    data: {
      tokenHash: hashActionToken(raw),
      purpose: input.purpose,
      userId: input.userId,
      newEmail: input.newEmail ?? null,
      expiresAt,
    },
  });

  return raw;
}

export type FoundActionToken = {
  id: string;
  userId: string;
  purpose: string;
  newEmail: string | null;
  expiresAt: Date;
};

export async function findActionToken(
  raw: string,
  purpose: ActionPurpose
): Promise<FoundActionToken | null> {
  if (!raw) return null;

  const token = await prisma.actionToken.findUnique({
    where: { tokenHash: hashActionToken(raw) },
  });

  if (!token || token.purpose !== purpose) return null;
  if (token.expiresAt.getTime() < Date.now()) return null;

  return token;
}

/** Удаляет использованный или отозванный токен. */
export async function deleteActionToken(id: string): Promise<void> {
  await prisma.actionToken.delete({ where: { id } }).catch(() => undefined);
}
