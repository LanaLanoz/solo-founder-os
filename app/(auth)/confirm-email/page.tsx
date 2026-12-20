"use client";

/**
 * Подтверждение нового email по ссылке из письма.
 * Токен одноразовый; после успеха обновляем сессию, если пользователь вошёл.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { AuthShell } from "@/components/auth-shell";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";

type Status = "loading" | "success" | "error";

export default function ConfirmEmailPage() {
  const { data: session, status: sessionStatus, update } = useSession();
  const [status, setStatus] = useState<Status>("loading");
  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!token) {
      setStatus("error");
      setError("В ссылке нет токена. Запросите смену email заново.");
      return;
    }

    (async () => {
      try {
        const res = await fetch("/api/profile/email/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setError(data.error || "Не удалось подтвердить email");
          return;
        }

        const confirmedEmail = typeof data.email === "string" ? data.email : "";
        const confirmedUserId = typeof data.userId === "string" ? data.userId : "";
        const confirmedTokenVersion =
          typeof data.tokenVersion === "number" ? data.tokenVersion : undefined;
        setNewEmail(confirmedEmail);
        setStatus("success");

        // Обновляем JWT только если подтверждается email текущего пользователя.
        if (
          sessionStatus === "authenticated" &&
          confirmedEmail &&
          session?.user?.id === confirmedUserId
        ) {
          await update({ email: confirmedEmail, tokenVersion: confirmedTokenVersion });
        }
      } catch {
        setStatus("error");
        setError("Ошибка сети. Попробуйте открыть ссылку ещё раз.");
      }
    })();
  }, [session, sessionStatus, update]);

  return (
    <AuthShell
      title="Подтверждение email"
      subtitle="Проверяем ссылку из письма."
      footer={
        <>
          Нужна помощь?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Войти
          </Link>
        </>
      }
    >
      {status === "loading" && (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Подтверждаем…
        </div>
      )}

      {status === "success" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Email подтверждён{newEmail ? `: ${newEmail}` : ""}. Теперь используйте его для входа.
            </span>
          </div>
          <Link
            href={sessionStatus === "authenticated" ? "/profile" : "/login"}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90"
          >
            <Mail className="h-4 w-4" />
            {sessionStatus === "authenticated" ? "В личный кабинет" : "Ко входу"}
          </Link>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Link
            href={sessionStatus === "authenticated" ? "/profile" : "/login"}
            className="inline-flex w-full items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            {sessionStatus === "authenticated" ? "Вернуться в профиль" : "Ко входу"}
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
