"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AppHeader } from "@/components/app-header";
import {
  FileText,
  Trash2,
  Download,
  X,
  Plus,
  FolderOpen,
  Sparkles,
} from "lucide-react";

type Artifact = {
  id: string;
  title: string;
  type: string;
  content: string;
  folder: string;
  sourceAgent?: string | null;
  createdAt: string;
};

const TYPE_STYLES: Record<string, string> = {
  document: "bg-sky-500/10 text-sky-400",
  plan: "bg-emerald-500/10 text-emerald-400",
  table: "bg-amber-500/10 text-amber-400",
  script: "bg-fuchsia-500/10 text-fuchsia-400",
  analysis: "bg-violet-500/10 text-violet-400",
};

export default function ArtifactsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Artifact | null>(null);

  const load = async () => {
    const res = await fetch("/api/artifacts");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.ok) setItems(await res.json());
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = async (id: string) => {
    if (!confirm("Удалить артефакт?")) return;
    const res = await fetch(`/api/artifacts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const download = (artifact: Artifact) => {
    const blob = new Blob([artifact.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${artifact.title.replace(/[\\/:*?"<>|]/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen">
      <AppHeader active="artifacts" />

      <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:py-12">
        <section className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground">
              <FolderOpen className="h-3.5 w-3.5 text-primary" />
              Рабочий стол
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Артефакты</h1>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Сохранённые результаты от AI-агентов: планы, анализы, таблицы и документы.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90 sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Новый артефакт в чате
          </Link>
        </section>

        {loading ? (
          <div className="surface flex items-center justify-center p-16 text-muted-foreground">
            Загрузка…
          </div>
        ) : items.length === 0 ? (
          <div className="surface flex flex-col items-center justify-center px-6 py-20 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-7 w-7" />
            </span>
            <h2 className="mt-5 text-lg font-semibold">Здесь пока пусто</h2>
            <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
              Откройте чат с агентом и нажмите «В артефакт», чтобы сохранить полезный ответ.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              Перейти к агентам
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((a, i) => (
              <div
                key={a.id}
                className={`surface surface-hover animate-fade-up flex flex-col p-5 delay-${Math.min(i + 1, 5)}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      TYPE_STYLES[a.type] ?? "bg-muted text-muted-foreground"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {a.type}
                  </span>
                  <button
                    onClick={() => remove(a.id)}
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    title="Удалить"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="mt-3 line-clamp-2 font-semibold leading-snug">{a.title}</h3>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground whitespace-pre-wrap">
                  {a.content}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  <span className="truncate">
                    {a.sourceAgent ? `${a.sourceAgent} · ` : ""}
                    {new Date(a.createdAt).toLocaleDateString("ru-RU")}
                  </span>
                  <button
                    onClick={() => setOpen(a)}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Открыть <span aria-hidden>→</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border/60 px-6 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">{open.title}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {open.type}
                  {open.sourceAgent ? ` · ${open.sourceAgent}` : ""} ·{" "}
                  {new Date(open.createdAt).toLocaleString("ru-RU")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => download(open)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm transition-colors hover:bg-muted"
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">.md</span>
                </button>
                <button
                  onClick={() => setOpen(null)}
                  className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Закрыть"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-[calc(85vh-5rem)] overflow-auto px-6 py-5 text-sm [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mb-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-2 [&_table]:w-full [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{open.content}</ReactMarkdown>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
