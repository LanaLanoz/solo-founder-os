import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";

const schema = z.object({
  mrr: z.number().optional(),
  expenses: z.number().optional(),
  runway: z.number().optional(),
  nps: z.number().int().optional(),
  customers: z.number().int().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const metrics = await prisma.metric.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return NextResponse.json({ metric: metrics[0] ?? null, metrics });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Невалидные данные" }, { status: 400 });
  const metric = await prisma.metric.create({ data: { userId: user.id, ...parsed.data } });
  return NextResponse.json({ metric }, { status: 201 });
}
