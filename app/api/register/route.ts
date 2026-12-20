import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import { getRegistrationMode, isInviteCodeValid } from "@/lib/auth/registration";
import { normalizeInviteCode } from "@/lib/invites/code";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const schema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  inviteCode: z.string().optional(),
});

class InviteUnavailableError extends Error {}

/** Возвращает режим регистрации, чтобы UI знал, показывать ли поле инвайта. */
export async function GET() {
  const mode = getRegistrationMode();
  return NextResponse.json({ mode, inviteRequired: mode === "invite" });
}

export async function POST(req: NextRequest) {
  // Ограничение перебора инвайт-кодов и массовых регистраций с одного IP.
  const ip = getClientIp(req);
  const limit = consumeRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSec);

  try {
    const mode = getRegistrationMode();
    if (mode === "closed") {
      return NextResponse.json(
        { error: "Регистрация закрыта. Попросите администратора создать аккаунт." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Невалидные данные" }, { status: 400 });
    }

    // Инвайт из БД (персональный) или legacy-код из .env (для bootstrap).
    let invite: { id: string; maxUses: number; usedCount: number; expiresAt: Date | null } | null =
      null;

    if (mode === "invite") {
      const code = normalizeInviteCode(parsed.data.inviteCode);
      if (!code) {
        return NextResponse.json(
          { error: "Введите код приглашения" },
          { status: 403 }
        );
      }

      const dbInvite = await prisma.inviteCode.findUnique({
        where: { code },
        select: { id: true, maxUses: true, usedCount: true, expiresAt: true },
      });

      if (dbInvite) {
        if (dbInvite.expiresAt && dbInvite.expiresAt.getTime() < Date.now()) {
          return NextResponse.json(
            { error: "Срок действия кода приглашения истёк" },
            { status: 403 }
          );
        }
        if (dbInvite.usedCount >= dbInvite.maxUses) {
          return NextResponse.json(
            { error: "Код приглашения уже использован" },
            { status: 403 }
          );
        }
        invite = dbInvite;
      } else if (!isInviteCodeValid(code)) {
        return NextResponse.json(
          { error: "Неверный или отсутствующий код приглашения" },
          { status: 403 }
        );
      }
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже существует" },
        { status: 409 }
      );
    }

    const user = await prisma.$transaction(async (tx) => {
      if (invite) {
        // Атомарно проверяем лимит и занимаем использование.
        const updated = await tx.inviteCode.updateMany({
          where: { id: invite.id, usedCount: { lt: invite.maxUses } },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count === 0) throw new InviteUnavailableError();
      }

      const created = await tx.user.create({
        data: {
          name: parsed.data.name,
          email,
          password: hashPassword(parsed.data.password),
        },
        select: { id: true, email: true, name: true },
      });

      if (invite) {
        await tx.inviteUsage.create({
          data: { inviteId: invite.id, userId: created.id },
        });
      }

      return created;
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (e) {
    if (e instanceof InviteUnavailableError) {
      return NextResponse.json(
        { error: "Код приглашения уже использован" },
        { status: 409 }
      );
    }
    // Гонка двух одновременных регистраций с одним email.
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      return NextResponse.json(
        { error: "Пользователь с таким email уже существует" },
        { status: 409 }
      );
    }
    console.error("Register error", e);
    return NextResponse.json({ error: "Ошибка сервера" }, { status: 500 });
  }
}
