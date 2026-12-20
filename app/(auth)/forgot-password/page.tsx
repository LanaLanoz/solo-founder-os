"use client";

/**
 * Запрос на восстановление пароля.
 * В dev-режиме без почтового провайдера показывает ссылку прямо на странице.
 */
import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось отправить запрос");
        return;
      }
      setSent(true);
      if (typeof data.devLink === "string") setDevLink(data.devLink);
    } catch {
      setError("Ошибка сети. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Восстановление пароля"
      subtitle="Укажите email — мы отправим ссылку для сброса пароля."
      footer={
        <>
          Вспомнили пароль?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Войти
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Если аккаунт с таким email существует, письмо со ссылкой отправлено.
              Ссылка действует 1 час.
            </span>
          </div>

          {devLink && (
            <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-sm">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Dev-режим: почта не настроена
              </p>
              <Link
                href={devLink}
                className="break-all text-primary underline underline-offset-2"
              >
                Открыть ссылку сброса пароля
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSent(false);
              setDevLink(null);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            Отправить ещё раз
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field pl-10"
                placeholder="founder@example.com"
                autoComplete="email"
                required
              />
            </div>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Отправка…
              </>
            ) : (
              <>
                Отправить ссылку
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
