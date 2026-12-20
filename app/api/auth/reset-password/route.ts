/**
 * Установка нового пароля по одноразовому токену.
 *
 * POST /api/auth/reset-password
 * Body: { token, password }
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import { deleteActionToken, findActionToken } from "@/lib/auth/tokens";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const schema = z.object({
  token: z.string().min(20),
  password: z.string().min(6, "Пароль должен быть не короче 6 символов").max(100),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = consumeRateLimit(`reset-password:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSec);

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалидные данные" },
      { status: 400 }
    );
  }

  const token = await findActionToken(parsed.data.token, "password-reset");
  if (!token) {
    return NextResponse.json(
      { error: "Ссылка недействительна или истекла. Запросите восстановление ещё раз." },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: token.userId },
    data: {
      password: hashPassword(parsed.data.password),
      tokenVersion: { increment: 1 },
    },
  });

  // Токен одноразовый: удаляем все запросы на сброс этого пользователя.
  await prisma.actionToken.deleteMany({
    where: { userId: token.userId, purpose: "password-reset" },
  });
  await deleteActionToken(token.id);

  return NextResponse.json({ success: true });
}
