/**
 * Смена пароля текущего пользователя.
 *
 * POST /api/profile/password
 * Body: { currentPassword?: string, newPassword: string }
 *
 * Если у аккаунта ещё нет пароля (создан в dev-режиме без пароля),
 * текущий пароль не требуется — пользователь задаёт его впервые.
 *
 * После смены увеличиваем tokenVersion: все другие сессии становятся
 * недействительными, а текущая обновляется на клиенте.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

const ChangePasswordSchema = z.object({
  currentPassword: z.string().optional().default(""),
  newPassword: z.string().min(6, "Новый пароль должен быть не короче 6 символов").max(100),
});

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = consumeRateLimit(`password:${sessionUser.id}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSec);

  const body = await req.json().catch(() => null);
  const parsed = ChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалидные данные" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { password: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
  }

  // Если пароль уже установлен — проверяем текущий.
  if (user.password) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json({ error: "Введите текущий пароль" }, { status: 400 });
    }
    if (!verifyPassword(parsed.data.currentPassword, user.password)) {
      return NextResponse.json({ error: "Текущий пароль неверен" }, { status: 400 });
    }
  }

  const updated = await prisma.user.update({
    where: { id: sessionUser.id },
    data: {
      password: hashPassword(parsed.data.newPassword),
      tokenVersion: { increment: 1 },
    },
    select: { tokenVersion: true },
  });

  return NextResponse.json({ success: true, tokenVersion: updated.tokenVersion });
}
