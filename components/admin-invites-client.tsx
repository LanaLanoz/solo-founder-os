"use client";

/**
 * Админ-страница инвайт-кодов: создание, просмотр использований, отзыв.
 * Доступ проверяется на сервере в app/admin/invites/page.tsx.
 */
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/app-header";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Copy,
  Link2,
  Loader2,
  Plus,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";

type InviteUsage = {
  usedAt: string;
  user: { email: string; name: string | null };
};

type Invite = {
  id: string;
  code: string;
  note: string | null;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
  usages: InviteUsage[];
};

function formatDate(iso: string | null): string {
  if (!iso) return "бессрочно";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function inviteStatus(invite: Invite, now: number): { label: string; className: string } {
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < now) {
    return { label: "Истёк", className: "bg-muted text-muted-foreground" };
  }
  if (invite.usedCount >= invite.maxUses) {
    return { label: "Использован", className: "bg-amber-500/10 text-amber-400" };
  }
  return { label: "Активен", className: "bg-emerald-500/10 text-emerald-400" };
}

export function AdminInvitesClient() {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [note, setNote] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresInDays, setExpiresInDays] = useState("30");
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/admin/invites");
      if (res.status === 401) {
        window.location.href = "/login?next=/admin/invites";
        return;
      }
      if (res.status === 403) {
        window.location.href = "/dashboard";
        return;
      }
      if (!res.ok) {
        setError("Не удалось загрузить инвайт-коды");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setInvites(Array.isArray(data.invites) ? data.invites : []);
      setLoading(false);
    })();
  }, []);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Браузер не разрешил копирование — скопируйте вручную");
    }
  };

  const copyLink = async (code: string) => {
    const link = `${window.location.origin}/register?invite=${encodeURIComponent(code)}`;
    await copyText(link, `link:${code}`);
  };

  const createInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError("");
    setCreatedCode(null);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: note.trim() || undefined,
          maxUses: Number(maxUses) || 1,
          expiresInDays: Number(expiresInDays) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось создать код");
        return;
      }

      const invite: Invite = { ...data.invite, usages: [] };
      setInvites((prev) => [invite, ...prev]);
      setCreatedCode(invite.code);
      setNote("");
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setCreating(false);
    }
  };

  const revokeInvite = async (invite: Invite) => {
    const confirmed = window.confirm(
      `Отозвать код ${invite.code}? Он сразу перестанет работать, история использований удалится.`
    );
    if (!confirmed) return;

    const res = await fetch(`/api/admin/invites?id=${encodeURIComponent(invite.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setError("Не удалось отозвать код");
      return;
    }
    setInvites((prev) => prev.filter((item) => item.id !== invite.id));
  };

  const now = Date.now();

  return (
    <div className="min-h-screen">
      <AppHeader active="admin" />

      <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:py-12">
        <section className="animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Администрирование
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Инвайт-коды</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Создавайте персональные коды с лимитом использований и сроком действия.
            Регистрация новых пользователей возможна только по действующему коду.
          </p>
        </section>

        {/* Создание */}
        <section className="surface animate-fade-up p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Plus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-semibold">Новый код</h2>
              <p className="text-xs text-muted-foreground">Код генерируется автоматически</p>
            </div>
          </div>

          <form onSubmit={createInvite} className="grid gap-4 sm:grid-cols-4">
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium">Заметка</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="field"
                placeholder="Например: для Марии"
                maxLength={200}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Использований</span>
              <input
                type="number"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                className="field"
                min={1}
                max={1000}
                required
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Срок, дней</span>
              <input
                type="number"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className="field"
                min={0}
                max={3650}
                required
              />
              <span className="mt-1 block text-xs text-muted-foreground">0 — бессрочно</span>
            </label>

            <div className="sm:col-span-4">
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />}
                Создать код
              </button>
            </div>
          </form>

          {createdCode && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-emerald-400">Код создан</p>
                <p className="mt-1 font-mono text-lg font-semibold">{createdCode}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyText(createdCode, "created")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                >
                  {copied === "created" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Скопировать код
                </button>
                <button
                  type="button"
                  onClick={() => copyLink(createdCode)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                >
                  {copied === `link:${createdCode}` ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  Ссылка для регистрации
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Список */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Все коды</h2>
            <span className="text-xs text-muted-foreground">{invites.length} шт.</span>
          </div>

          {loading ? (
            <div className="surface flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Загрузка…
            </div>
          ) : invites.length === 0 ? (
            <div className="surface p-10 text-center">
              <Ticket className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                Пока нет ни одного кода. Создайте первый — без него регистрация недоступна.
              </p>
            </div>
          ) : (
            invites.map((invite) => {
              const status = inviteStatus(invite, now);
              return (
                <article key={invite.id} className="surface p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="rounded-lg bg-muted px-2.5 py-1 font-mono text-sm font-semibold">
                          {invite.code}
                        </code>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}>
                          {status.label}
                        </span>
                        {invite.note && (
                          <span className="truncate text-xs text-muted-foreground">{invite.note}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {invite.usedCount} / {invite.maxUses}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          до {formatDate(invite.expiresAt)}
                        </span>
                        <span>создан {formatDate(invite.createdAt)}</span>
                      </div>

                      {invite.usages.length > 0 && (
                        <div className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Использовали: </span>
                          {invite.usages
                            .map((usage) => usage.user.email)
                            .join(", ")}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(invite.code, invite.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                      >
                        {copied === invite.id ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Код
                      </button>
                      <button
                        type="button"
                        onClick={() => copyLink(invite.code)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                      >
                        {copied === `link:${invite.code}` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" />
                        )}
                        Ссылка
                      </button>
                      <button
                        type="button"
                        onClick={() => void revokeInvite(invite)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Отозвать
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
