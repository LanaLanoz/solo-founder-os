/**
 * API личного кабинета пользователя.
 *
 * GET   /api/profile — профиль и сводная статистика
 * PATCH /api/profile — изменить имя
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, "Имя не может быть пустым").max(100),
});

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = sessionUser.id;

  const [user, brief, conversations, artifacts, metrics] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        role: true,
        createdAt: true,
      },
    }),
    prisma.founderBrief.findUnique({
      where: { userId },
      select: { businessName: true },
    }),
    prisma.conversation.count({ where: { userId } }),
    prisma.artifact.count({ where: { userId } }),
    prisma.metric.count({ where: { userId } }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      hasPassword: Boolean(user.password),
      createdAt: user.createdAt,
    },
    stats: {
      hasBrief: Boolean(brief),
      businessName: brief?.businessName ?? null,
      conversations,
      artifacts,
      metrics,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалидные данные" },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id: sessionUser.id },
    data: { name: parsed.data.name },
    select: { id: true, name: true, email: true },
  });

  return NextResponse.json({ user });
}
