"use client";

import { useChat } from "ai/react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const AGENTS: Record<string, { title: string; description: string; icon: string }> = {
  cfo: { title: "CFO", description: "Финансы, метрики, unit-экономика", icon: "💰" },
  cpo: { title: "CPO", description: "Продукт, стратегия, UX", icon: "📦" },
  cmo: { title: "CMO", description: "Маркетинг, клиенты, воронки", icon: "📢" },
  cto: { title: "CTO", description: "Технологии, архитектура, DevOps", icon: "💻" },
  coo: { title: "COO", description: "Операции, процессы, продуктивность", icon: "⚙️" },
  risk: { title: "Risk", description: "Анализ рисков, сценарии", icon: "🛡️" },
};

const PROMPT_TEMPLATES: Record<string, string[]> = {
  cfo: ["Сделай план на 30 дней", "Посчитай unit-экономику", "Оцени runway и риски кэша"],
  cpo: ["Сделай план на 30 дней", "Приоритизируй фичи для MVP", "Определи метрики продукта"],
  cmo: ["Сделай план на 30 дней", "Предложи GTM-стратегию", "Составь контент-план на 2 недели"],
  cto: ["Сделай план на 30 дней", "Оцени технические риски", "Предложи архитектуру MVP"],
  coo: ["Сделай план на 30 дней", "Оптимизируй операционные процессы", "Составь чек-лист запуска"],
  risk: ["Сделай план на 30 дней", "Оцени риски запуска", "Составь матрицу рисков и митигаций"],
};

export default function AgentChatPage() {
  const params = useParams<{ id: string }>();
  const agentId = params.id;
  const agent = AGENTS[agentId];
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [brief, setBrief] = useState<Record<string, string> | null>(null);
  const [model, setModel] = useState("qwen3.5-9b:q4_k_m");
  const [conversations, setConversations] = useState<Array<{ id: string; title: string | null; updatedAt: string }>>([]);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshConversations = async () => {
    const res = await fetch(`/api/agents?agentId=${encodeURIComponent(agentId)}&list=1`);
    if (res.ok) {
      const json = await res.json();
      setConversations(json.conversations || []);
    }
  };

  const loadConversation = async (id: string) => {
    const res = await fetch(`/api/agents?conversationId=${encodeURIComponent(id)}`);
    if (!res.ok) return;
    const json = await res.json();
    if (json.conversation) {
      setConversationId(json.conversation.id);
      setMessages(json.conversation.messages.map((m: { id: string; role: string; content: string }) => ({ id: m.id, role: m.role, content: m.content })));
    }
  };

  const newChat = () => {
    setConversationId(undefined);
    setMessages([]);
  };

  const deleteConversation = async (id: string) => {
    if (!confirm("Удалить чат?")) return;
    await fetch(`/api/agents?conversationId=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (conversationId === id) newChat();
    await refreshConversations();
  };

  const { messages, input, handleInputChange, handleSubmit, isLoading, error, setMessages, append, stop, reload } = useChat({
    api: "/api/agents",
    body: { agentId, conversationId, model },
    onResponse(res) {
      if (res.status === 401) { window.location.href = "/login"; return; }
      const id = res.headers.get("x-conversation-id");
      if (id) setConversationId(id);
    },
    onFinish() {
      void refreshConversations();
    },
  });

  useEffect(() => {
    (async () => {
      const [convRes, briefRes, listRes] = await Promise.all([
        fetch(`/api/agents?agentId=${encodeURIComponent(agentId)}`),
        fetch("/api/brief"),
        fetch(`/api/agents?agentId=${encodeURIComponent(agentId)}&list=1`),
      ]);
      if (convRes.status === 401 || briefRes.status === 401) { window.location.href = "/login"; return; }
      if (convRes.ok) {
        const json = await convRes.json();
        if (json.conversation) {
          setConversationId(json.conversation.id);
          setMessages(json.conversation.messages.map((m: { id: string; role: string; content: string }) => ({ id: m.id, role: m.role, content: m.content })));
        }
      }
      if (briefRes.ok) {
        const json = await briefRes.json();
        if (json.found && json.data) setBrief(json.data as Record<string, string>);
      }
      if (listRes.ok) {
        const json = await listRes.json();
        setConversations(json.conversations || []);
      }
    })();
  }, [agentId, setMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!agent) {
    return <div className="flex min-h-screen items-center justify-center">Агент не найден</div>;
  }

  const saveArtifact = async () => {
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) return alert("Нет ответа для сохранения");
    const res = await fetch("/api/artifacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${agent.title}: ${lastAssistant.content.slice(0, 40)}`,
        type: "document",
        content: lastAssistant.content,
        sourceAgent: agentId.toUpperCase(),
      }),
    });
    alert(res.ok ? "Сохранено в Рабочий стол" : "Ошибка сохранения");
  };

  const exportChat = () => {
    if (messages.length === 0) return alert("Нет сообщений для экспорта");
    const md = `# Чат с ${agent.title}\n\n` + messages.map((m) => `## ${m.role === "user" ? "Пользователь" : agent.title}\n\n${m.content}`).join("\n\n---\n\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-${agentId}-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between px-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen((v) => !v)} className="rounded-md p-2 hover:bg-muted" title="Панель">☰</button>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg brand-gradient text-lg text-white shadow-sm">{agent.icon}</div>
            <div className="min-w-0">
              <h1 className="font-semibold leading-none">{agent.title}</h1>
              <p className="truncate text-xs text-muted-foreground">{agent.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select value={model} onChange={(e) => setModel(e.target.value)} className="rounded-md border bg-background px-2 py-1.5 text-xs max-w-[180px]">
              <option value="qwen3.5-9b:q4_k_m">qwen3.5-9b</option>
              <option value="qwen3.6-35b-a3b:q3_k_xl">qwen3.6-35b</option>
            </select>
            <button onClick={exportChat} className="hidden sm:inline-flex rounded-md border px-3 py-1.5 text-xs hover:bg-muted">Экспорт</button>
            <button onClick={saveArtifact} className="hidden sm:inline-flex rounded-md border px-3 py-1.5 text-xs hover:bg-muted">В артефакт</button>
            <Link href="/dashboard" className="rounded-md border px-3 py-1.5 text-xs hover:bg-muted">Дашборд</Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <aside className="w-72 shrink-0 border-r bg-muted/20 p-4 text-sm overflow-y-auto space-y-6">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-semibold">Чаты</h2>
                <button onClick={newChat} className="text-xs text-primary hover:underline">+ Новый</button>
              </div>
              <div className="space-y-1">
                {conversations.length === 0 && <p className="text-xs text-muted-foreground">Нет чатов</p>}
                {conversations.map((c) => (
                  <div key={c.id} className={`group flex items-center gap-1 rounded px-2 py-1.5 text-xs ${conversationId === c.id ? "bg-muted" : "hover:bg-muted/60"}`}>
                    <button onClick={() => loadConversation(c.id)} className="flex-1 truncate text-left" title={c.title || "Без названия"}>
                      {c.title || "Без названия"}
                    </button>
                    <button onClick={() => deleteConversation(c.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive">×</button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-3 font-semibold">Бриф основателя</h2>
              {brief ? (
                <div className="space-y-3 text-xs">
                  {[
                    ["Бизнес", brief.businessName],
                    ["Ценность", brief.valueProposition],
                    ["Аудитория", brief.targetAudience],
                    ["Проблема", brief.mainPain],
                    ["Монетизация", brief.revenueModel],
                    ["Стадия", brief.currentStage],
                    ["Цель 3 мес", brief.goalsShortTerm],
                  ].map(([label, val]) => val ? (
                    <div key={label as string}>
                      <div className="font-medium text-muted-foreground">{label}</div>
                      <div className="mt-0.5 whitespace-pre-wrap">{val}</div>
                    </div>
                  ) : null)}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Бриф не заполнен.</p>
              )}
              <Link href="/onboarding" className="mt-4 inline-block text-xs text-primary underline">Редактировать бриф →</Link>
            </div>
          </aside>
        )}

        <main className="flex flex-1 flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mx-auto max-w-3xl space-y-4">
              {messages.length === 0 && (
                <div className="py-20 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl brand-gradient text-3xl text-white shadow-lg shadow-primary/20">{agent.icon}</div>
                  <h2 className="text-xl font-semibold">{agent.title}</h2>
                  <p className="mx-auto mt-2 max-w-md text-muted-foreground">Задайте вопрос — агент ответит с учётом вашего брифа и метрик.</p>
                </div>
              )}
              {messages.map((m, i) => {
                const isLastAssistant = m.role === "assistant" && i === messages.length - 1;
                return (
                  <div key={m.id} className={`rounded-2xl px-4 py-3 text-sm shadow-sm ${m.role === "user" ? "bg-primary text-primary-foreground ml-12 rounded-br-md" : "bg-card border mr-12 rounded-bl-md"}`}>
                    {m.role === "user" ? (
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    ) : (
                      <>
                        <div className="markdown-body [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mb-2 [&_h3]:font-semibold [&_h3]:mb-1 [&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_code]:py-0.5 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-background/60 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:italic">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                        </div>
                        <div className="mt-2 flex gap-2 text-xs text-muted-foreground">
                          <button onClick={() => navigator.clipboard.writeText(m.content)} className="hover:text-foreground">Копировать</button>
                          {isLastAssistant && !isLoading && <button onClick={() => reload()} className="hover:text-foreground">Повторить</button>}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
              {error && (
                <div className="flex items-center gap-3 text-sm text-destructive">
                  <span>Ошибка: {error.message}</span>
                  <button onClick={() => reload()} className="underline">Повторить</button>
                </div>
              )}
              <div ref={endRef} />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="border-t bg-background p-4">
            <div className="mx-auto max-w-3xl space-y-2">
              <div className="flex flex-wrap gap-2">
                {(PROMPT_TEMPLATES[agentId] || PROMPT_TEMPLATES.cfo).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void append({ role: "user", content: t })}
                    className="rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs transition-colors hover:border-primary/40 hover:bg-muted disabled:opacity-50"
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <textarea
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement)?.requestSubmit(); } }}
                  placeholder={`Спросите ${agent.title}...`}
                  className="min-h-[52px] flex-1 rounded-xl border bg-muted/30 px-4 py-3 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={2}
                  disabled={isLoading}
                />
                {isLoading ? (
                  <button type="button" onClick={() => stop()} className="self-end rounded-xl border px-4 py-3 text-sm hover:bg-muted">Stop</button>
                ) : (
                  <button type="submit" disabled={!input.trim()}
                    className="self-end rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">Отправить</button>
                )}
              </div>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
