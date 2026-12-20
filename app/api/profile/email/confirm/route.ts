/**
 * Подтверждение нового email по одноразовому токену.
 *
 * POST /api/profile/email/confirm
 * Body: { token }
 *
 * Эндпоинт публичный: ссылка из письма может быть открыта на другом устройстве.
 * Сам токен и является доказательством доступа.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { deleteActionToken, findActionToken } from "@/lib/auth/tokens";

const schema = z.object({
  token: z.string().min(20),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Невалидный токен" }, { status: 400 });
  }

  const token = await findActionToken(parsed.data.token, "email-change");
  if (!token || !token.newEmail) {
    return NextResponse.json(
      { error: "Ссылка недействительна или истекла. Запросите смену email ещё раз." },
      { status: 400 }
    );
  }

  const taken = await prisma.user.findUnique({
    where: { email: token.newEmail },
    select: { id: true },
  });
  if (taken && taken.id !== token.userId) {
    return NextResponse.json({ error: "Этот email уже используется" }, { status: 409 });
  }

  let updatedTokenVersion: number;
  try {
    const updated = await prisma.user.update({
      where: { id: token.userId },
      data: {
        email: token.newEmail,
        tokenVersion: { increment: 1 },
      },
      select: { tokenVersion: true },
    });
    updatedTokenVersion = updated.tokenVersion;
  } catch (e) {
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      return NextResponse.json({ error: "Этот email уже используется" }, { status: 409 });
    }
    console.error("Email confirm error", e);
    return NextResponse.json({ error: "Ошибка сервера" }, { status: 500 });
  }

  await prisma.actionToken.deleteMany({
    where: { userId: token.userId, purpose: "email-change" },
  });
  await deleteActionToken(token.id);

  return NextResponse.json({
    success: true,
    email: token.newEmail,
    userId: token.userId,
    tokenVersion: updatedTokenVersion,
  });
}
