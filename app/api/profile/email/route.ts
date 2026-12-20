/**
 * Запрос на смену email.
 *
 * POST /api/profile/email
 * Body: { newEmail, currentPassword }
 *
 * Подтверждение приходит на НОВЫЙ адрес — так мы проверяем, что он существует
 * и принадлежит пользователю. Пока ссылка не подтверждена, email не меняется.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { createActionToken } from "@/lib/auth/tokens";
import { appUrl, sendMail } from "@/lib/email/mailer";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

const schema = z.object({
  newEmail: z.string().email("Введите корректный email"),
  currentPassword: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = consumeRateLimit(`email-change:${sessionUser.id}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSec);

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалидные данные" },
      { status: 400 }
    );
  }

  const newEmail = parsed.data.newEmail.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, email: true, name: true, password: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
  }

  if (newEmail === user.email) {
    return NextResponse.json({ error: "Этот email уже привязан к аккаунту" }, { status: 400 });
  }

  // Смена email — чувствительное действие: нужен текущий пароль.
  if (!user.password) {
    return NextResponse.json(
      { error: "Сначала задайте пароль в разделе «Безопасность»" },
      { status: 400 }
    );
  }
  if (!parsed.data.currentPassword || !verifyPassword(parsed.data.currentPassword, user.password)) {
    return NextResponse.json({ error: "Текущий пароль неверен" }, { status: 400 });
  }

  const taken = await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } });
  if (taken) {
    return NextResponse.json({ error: "Этот email уже используется" }, { status: 409 });
  }

  const token = await createActionToken({
    userId: user.id,
    purpose: "email-change",
    newEmail,
  });
  const link = appUrl(`/confirm-email?token=${encodeURIComponent(token)}`);

  const result = await sendMail({
    to: newEmail,
    subject: "Подтверждение нового email — Solo Founder OS",
    text: [
      `Здравствуйте${user.name ? `, ${user.name}` : ""}!`,
      "",
      "Вы запросили смену email в Solo Founder OS.",
      "Чтобы подтвердить новый адрес, перейдите по ссылке (действует 1 час):",
      link,
      "",
      `Если это были не вы, проигнорируйте письмо — текущий адрес ${user.email} останется прежним.`,
    ].join("\n"),
  });

  const devLink =
    process.env.NODE_ENV !== "production" && !result.delivered ? link : undefined;

  return NextResponse.json({
    success: true,
    email: newEmail,
    devLink,
  });
}
