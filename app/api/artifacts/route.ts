/**
 * API роут для CRUD артефактов ("1. Рабочий стол").
 *
 * GET    /api/artifacts     — список артефактов пользователя
 * POST   /api/artifacts     — создание артефакта
 * DELETE /api/artifacts/:id — удаление артефакта
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { z } from "zod";

const CreateArtifactSchema = z.object({
  title: z.string().min(1),
  type: z.enum(["document", "plan", "table", "script", "analysis"]),
  content: z.string(),
  folder: z.string().default("1. Рабочий стол/Активные проекты/Без названия"),
  sourceAgent: z.string().optional(),
});

async function requireUserId() {
  const user = await getSessionUser();
  if (!user) return null;
  return user.id;
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const artifacts = await prisma.artifact.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(artifacts);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateArtifactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Невалидный запрос", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const userId = await requireUserId();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const artifact = await prisma.artifact.create({
      data: {
        userId,
        ...parsed.data,
      },
    });

    return NextResponse.json(artifact, { status: 201 });
  } catch (error) {
    console.error("Error creating artifact:", error);
    return NextResponse.json(
      { error: "Ошибка сервера" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Не указан ID артефакта" }, { status: 400 });

  await prisma.artifact.deleteMany({ where: { id, userId } });
  return NextResponse.json({ success: true });
}
