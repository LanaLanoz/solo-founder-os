/**
 * Запрос на восстановление пароля.
 *
 * POST /api/auth/forgot-password
 * Body: { email }
 *
 * Ответ всегда одинаковый, чтобы нельзя было перебором выяснить,
 * зарегистрирован ли email.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { createActionToken } from "@/lib/auth/tokens";
import { appUrl, sendMail } from "@/lib/email/mailer";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const ipLimit = consumeRateLimit(`forgot:ip:${ip}`, 5, 15 * 60 * 1000);
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfterSec);

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Введите корректный email" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();

  // Не даём засыпать один ящик письмами. Ответ всё равно нейтральный.
  const emailLimit = consumeRateLimit(`forgot:email:${email}`, 3, 15 * 60 * 1000);
  if (!emailLimit.allowed) {
    return NextResponse.json({ success: true });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    return NextResponse.json({ success: true });
  }

  const token = await createActionToken({
    userId: user.id,
    purpose: "password-reset",
  });
  const link = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);

  const result = await sendMail({
    to: user.email,
    subject: "Сброс пароля — Solo Founder OS",
    text: [
      `Здравствуйте${user.name ? `, ${user.name}` : ""}!`,
      "",
      "Чтобы задать новый пароль, перейдите по ссылке (действует 1 час):",
      link,
      "",
      "Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.",
    ].join("\n"),
  });

  // В dev без настроенного провайдера показываем ссылку прямо в интерфейсе.
  const devLink =
    process.env.NODE_ENV !== "production" && !result.delivered ? link : undefined;

  return NextResponse.json({ success: true, devLink });
}
