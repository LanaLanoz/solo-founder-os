/**
 * API роут для CRUD брифа основателя.
 *
 * GET    /api/brief     — получить бриф пользователя
 * POST   /api/brief     — создать/обновить бриф (upsert)
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { z } from "zod";

// Бриф основателя: 7 ключевых вопросов.
// Расширенные поля оставлены опциональными для обратной совместимости.
const BriefSchema = z.object({
  // 7 ключевых
  businessName: z.string().optional(),
  valueProposition: z.string().optional(),
  targetAudience: z.string().optional(),
  mainPain: z.string().optional(),
  revenueModel: z.string().optional(),
  currentStage: z.string().optional(),
  goalsShortTerm: z.string().optional(),
  // расширенные (необязательные)
  tagline: z.string().optional(),
  solutionDescription: z.string().optional(),
  competitors: z.string().optional(),
  competitiveAdvantage: z.string().optional(),
  teamSize: z.string().optional(),
  techStack: z.string().optional(),
  marketingChannels: z.string().optional(),
  goalsLongTerm: z.string().optional(),
  fundingStatus: z.string().optional(),
  monthlyExpenses: z.string().optional(),
  currentRevenue: z.string().optional(),
  biggestRisk: z.string().optional(),
  additionalNotes: z.string().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = user.id;

  const brief = await prisma.founderBrief.findUnique({
    where: { userId },
  });

  if (!brief) {
    return NextResponse.json({ found: false });
  }

  return NextResponse.json({ found: true, data: brief });
}

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = sessionUser.id;

    const body = await req.json();
    const parsed = BriefSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Невалидный запрос", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Upsert: создать новый или обновить существующий
    const brief = await prisma.founderBrief.upsert({
      where: { userId },
      update: parsed.data,
      create: {
        userId,
        ...parsed.data,
      },
    });

    return NextResponse.json(brief);
  } catch (error) {
    console.error("Error saving brief:", error);
    return NextResponse.json(
      { error: "Ошибка сервера" },
      { status: 500 }
    );
  }
}
