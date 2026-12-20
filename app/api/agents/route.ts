/**
 * API роут для стриминга ответов AI-агентов.
 * Использует Vercel AI SDK (streamText) для real-time стриминга.
 *
 * POST /api/agents
 * Body: { agentId: "cfo", message: "Какой runway у моего бизнеса?", conversationId?: string }
 */
import { streamText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { buildAgentSystemPrompt } from "@/lib/ai/prompts";
import { getSessionUser } from "@/lib/auth/session";
import { z } from "zod";

const ai = createOpenAI({
  baseURL: process.env.OPENAI_BASE_URL || "http://localhost:11434/v1",
  apiKey: process.env.OPENAI_API_KEY || "ollama",
});
const modelName = process.env.OPENAI_MODEL || "qwen3.5-9b:q4_k_m";

const RequestSchema = z.object({
  agentId: z.enum(["cfo", "cpo", "cmo", "cto", "coo", "risk"]),
  message: z.string().min(1).optional(),
  messages: z.array(z.object({ role: z.string(), content: z.string() })).optional(),
  conversationId: z.string().optional(),
  model: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  const conversationId = url.searchParams.get("conversationId");
  const list = url.searchParams.get("list");

  if (conversationId) {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, userId: sessionUser.id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        messages: conversation.messages.map((m) => ({ id: m.id, role: m.role, content: m.content })),
      },
    });
  }

  if (!agentId) return NextResponse.json({ error: "agentId required" }, { status: 400 });

  if (list === "1") {
    const conversations = await prisma.conversation.findMany({
      where: { userId: sessionUser.id, agentType: agentId.toUpperCase() },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, createdAt: true, updatedAt: true },
      take: 30,
    });
    return NextResponse.json({ conversations });
  }

  const conversation = await prisma.conversation.findFirst({
    where: { userId: sessionUser.id, agentType: agentId.toUpperCase() },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation) return NextResponse.json({ conversation: null });
  return NextResponse.json({
    conversation: {
      id: conversation.id,
      title: conversation.title,
      messages: conversation.messages.map((m) => ({ id: m.id, role: m.role, content: m.content })),
    },
  });
}

export async function DELETE(req: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("conversationId");
  if (!id) return NextResponse.json({ error: "conversationId required" }, { status: 400 });
  await prisma.conversation.deleteMany({ where: { id, userId: sessionUser.id } });
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Невалидный запрос", details: parsed.error.flatten() }, { status: 400 });
    }

    const { agentId, conversationId } = parsed.data;
    const message =
      parsed.data.message ||
      [...(parsed.data.messages || [])].reverse().find((m) => m.role === "user")?.content;
    if (!message) return NextResponse.json({ error: "Сообщение пустое" }, { status: 400 });
    const selectedModel = parsed.data.model || modelName;

    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = sessionUser.id;

    const brief = await prisma.founderBrief.findUnique({ where: { userId } });

    // Получаем историю сообщений, если conversationId передан
    let chatHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
    let finalConversationId = conversationId;

    if (conversationId) {
      const conversation = await prisma.conversation.findFirst({
        where: { id: conversationId, userId },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      });
      if (conversation) {
        finalConversationId = conversation.id;
        chatHistory = conversation.messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
      }
    }

    // Формируем system prompt из мастер-промпта + брифа
    const briefData = brief
      ? {
          businessName: brief.businessName,
          tagline: brief.tagline,
          valueProposition: brief.valueProposition,
          targetAudience: brief.targetAudience,
          mainPain: brief.mainPain,
          solutionDescription: brief.solutionDescription,
          competitors: brief.competitors,
          competitiveAdvantage: brief.competitiveAdvantage,
          revenueModel: brief.revenueModel,
          currentStage: brief.currentStage,
          teamSize: brief.teamSize,
          techStack: brief.techStack,
          marketingChannels: brief.marketingChannels,
          goalsShortTerm: brief.goalsShortTerm,
          goalsLongTerm: brief.goalsLongTerm,
          fundingStatus: brief.fundingStatus,
          monthlyExpenses: brief.monthlyExpenses,
          currentRevenue: brief.currentRevenue,
          biggestRisk: brief.biggestRisk,
          additionalNotes: brief.additionalNotes,
        }
      : {};

    const systemPrompt = buildAgentSystemPrompt(agentId, briefData);

    // Вызываем OpenAI с стримингом через Vercel AI SDK
    const result = streamText({
      model: ai(selectedModel),
      system: systemPrompt,
      messages: [...chatHistory, { role: "user" as const, content: message }],
      maxTokens: 4096,
      async onFinish({ text }) {
        if (finalConversationId && text) {
          await prisma.message.create({
            data: { conversationId: finalConversationId, role: "assistant", content: text },
          }).catch(console.error);
          await prisma.conversation.update({ where: { id: finalConversationId }, data: { updatedAt: new Date() } }).catch(() => {});
        }
      },
    });

    if (!finalConversationId) {
      const conversation = await prisma.conversation.create({
        data: {
          userId,
          agentType: agentId.toUpperCase(),
          title: message.slice(0, 50),
        },
      });
      finalConversationId = conversation.id;
    }

    await prisma.message.create({
      data: { conversationId: finalConversationId, role: "user", content: message },
    });
    await prisma.conversation.update({ where: { id: finalConversationId }, data: { updatedAt: new Date() } }).catch(() => {});

    return result.toDataStreamResponse({
      headers: { "x-conversation-id": finalConversationId || "" },
    });
  } catch (error) {
    console.error("Error in /api/agents:", error);
    return NextResponse.json(
      { error: "Ошибка сервера" },
      { status: 500 }
    );
  }
}
