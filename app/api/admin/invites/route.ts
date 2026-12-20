/**
 * Админские операции с инвайт-кодами.
 *
 * GET    /api/admin/invites — список кодов и кто их использовал
 * POST   /api/admin/invites — создать код
 * DELETE /api/admin/invites?id=... — отозвать код
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { generateInviteCode } from "@/lib/invites/code";

const CreateSchema = z.object({
  note: z.string().trim().max(200).optional(),
  maxUses: z.coerce.number().int().min(1).max(1000).optional(),
  expiresInDays: z.coerce.number().int().min(0).max(3650).optional(),
});

async function requireAdminOrResponse() {
  const user = await getSessionUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.role !== "ADMIN") {
    return { user: null, response: NextResponse.json({ error: "Доступ запрещён" }, { status: 403 }) };
  }
  return { user, response: null };
}

export async function GET() {
  const { user, response } = await requireAdminOrResponse();
  if (!user) return response;

  const invites = await prisma.inviteCode.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      usages: {
        orderBy: { usedAt: "asc" },
        select: {
          usedAt: true,
          user: { select: { email: true, name: true } },
        },
      },
    },
  });

  return NextResponse.json({ invites });
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireAdminOrResponse();
  if (!user) return response;

  const body = await req.json().catch(() => null);
  const parsed = CreateSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалидные данные" },
      { status: 400 }
    );
  }

  const maxUses = parsed.data.maxUses ?? 1;
  const expiresInDays = parsed.data.expiresInDays ?? 30;
  const expiresAt =
    expiresInDays > 0 ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000) : null;

  // Крайне маловероятная коллизия — просто пробуем ещё раз.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const invite = await prisma.inviteCode.create({
        data: {
          code: generateInviteCode(),
          note: parsed.data.note || null,
          maxUses,
          expiresAt,
          createdById: user.id,
        },
      });

      return NextResponse.json({ invite }, { status: 201 });
    } catch (e) {
      const isUniqueViolation =
        typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
      if (!isUniqueViolation) {
        console.error("Create invite error", e);
        return NextResponse.json({ error: "Ошибка сервера" }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ error: "Не удалось сгенерировать код" }, { status: 500 });
}

export async function DELETE(req: NextRequest) {
  const { user, response } = await requireAdminOrResponse();
  if (!user) return response;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Не указан ID кода" }, { status: 400 });
  }

  // deleteMany не падает, если код уже удалён; usages удалятся каскадом.
  const result = await prisma.inviteCode.deleteMany({ where: { id } });
  return NextResponse.json({ success: true, deleted: result.count });
}
