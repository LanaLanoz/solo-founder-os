"use client";

/**
 * Личный кабинет пользователя.
 *
 * Показывает данные аккаунта и статистику рабочего пространства,
 * позволяет изменить имя и пароль. Все данные изолированы по userId.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { AppHeader } from "@/components/app-header";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  ShieldCheck,
  UserRound,
} from "lucide-react";

type ProfileUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  hasPassword: boolean;
  createdAt: string;
};

type ProfileStats = {
  hasBrief: boolean;
  businessName: string | null;
  conversations: number;
  artifacts: number;
  metrics: number;
};

type Feedback = { kind: "success" | "error"; text: string } | null;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export default function ProfilePage() {
  const router = useRouter();
  const { update: updateSession } = useSession();

  const [user, setUser] = useState<ProfileUser | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<Feedback>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>(null);

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<Feedback>(null);
  const [emailDevLink, setEmailDevLink] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/profile");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const data: { user: ProfileUser; stats: ProfileStats } = await res.json();
        setUser(data.user);
        setStats(data.stats);
        setName(data.user.name ?? "");
      }
      setLoading(false);
    })();
  }, [router]);

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameFeedback({ kind: "error", text: "Имя не может быть пустым" });
      return;
    }

    setNameSaving(true);
    setNameFeedback(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNameFeedback({ kind: "error", text: data.error || "Не удалось сохранить имя" });
        return;
      }

      setUser((prev) => (prev ? { ...prev, name: data.user.name } : prev));
      await updateSession({ name: data.user.name });
      setNameFeedback({ kind: "success", text: "Имя обновлено" });
    } catch {
      setNameFeedback({ kind: "error", text: "Ошибка сети. Попробуйте ещё раз." });
    } finally {
      setNameSaving(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setPasswordFeedback({ kind: "error", text: "Новый пароль должен быть не короче 6 символов" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ kind: "error", text: "Пароли не совпадают" });
      return;
    }

    setPasswordSaving(true);
    setPasswordFeedback(null);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordFeedback({ kind: "error", text: data.error || "Не удалось изменить пароль" });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setUser((prev) => (prev ? { ...prev, hasPassword: true } : prev));
      if (typeof data.tokenVersion === "number") {
        await updateSession({ tokenVersion: data.tokenVersion });
      }
      setPasswordFeedback({ kind: "success", text: "Пароль изменён" });
    } catch {
      setPasswordFeedback({ kind: "error", text: "Ошибка сети. Попробуйте ещё раз." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const requestEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailSaving(true);
    setEmailFeedback(null);
    setEmailDevLink(null);

    try {
      const res = await fetch("/api/profile/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail, currentPassword: emailPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmailFeedback({ kind: "error", text: data.error || "Не удалось отправить подтверждение" });
        return;
      }

      if (typeof data.devLink === "string") setEmailDevLink(data.devLink);
      setEmailFeedback({
        kind: "success",
        text: `Ссылка подтверждения отправлена на ${data.email}. Email изменится после перехода по ней.`,
      });
      setNewEmail("");
      setEmailPassword("");
    } catch {
      setEmailFeedback({ kind: "error", text: "Ошибка сети. Попробуйте ещё раз." });
    } finally {
      setEmailSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <AppHeader active="profile" />
        <main className="mx-auto flex w-full max-w-4xl items-center justify-center px-4 py-24 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Загрузка профиля…
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen">
        <AppHeader active="profile" />
        <main className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-24 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="mt-3 text-muted-foreground">Не удалось загрузить профиль.</p>
          <Link href="/dashboard" className="mt-5 text-sm text-primary hover:underline">
            Вернуться на дашборд
          </Link>
        </main>
      </div>
    );
  }

  const displayName = user.name?.trim() || user.email.split("@")[0];
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen">
      <AppHeader active="profile" />

      <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:py-12">
        <div className="animate-fade-up">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            На дашборд
          </Link>
        </div>

        {/* Шапка профиля */}
        <section className="surface animate-fade-up flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl brand-gradient text-2xl font-bold text-white shadow-lg shadow-primary/25">
              {initial}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight">{displayName}</h1>
                {user.role === "ADMIN" && (
                  <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                    Администратор
                  </span>
                )}
              </div>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                С нами с {formatDate(user.createdAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted sm:self-auto"
          >
            <LogOut className="h-4 w-4" />
            Выйти
          </button>
        </section>

        {/* Статистика */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<UserRound className="h-4 w-4" />}
            label="Бриф"
            value={stats?.hasBrief ? stats.businessName || "Заполнен" : "Не заполнен"}
          />
          <StatCard
            icon={<MessageSquare className="h-4 w-4" />}
            label="Чатов"
            value={String(stats?.conversations ?? 0)}
          />
          <StatCard
            icon={<FileText className="h-4 w-4" />}
            label="Артефактов"
            value={String(stats?.artifacts ?? 0)}
          />
          <StatCard
            icon={<BarChart3 className="h-4 w-4" />}
            label="Записей метрик"
            value={String(stats?.metrics ?? 0)}
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Личные данные */}
          <section className="surface animate-fade-up p-6">
            <div className="mb-5 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UserRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-semibold">Личные данные</h2>
                <p className="text-xs text-muted-foreground">Как вас видят в системе</p>
              </div>
            </div>

            <form onSubmit={saveName} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Имя</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field"
                  placeholder="Как к вам обращаться"
                  maxLength={100}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Email</span>
                <input
                  type="email"
                  value={user.email}
                  className="field cursor-not-allowed opacity-60"
                  readOnly
                  disabled
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Чтобы изменить email, используйте раздел «Смена email» ниже.
                </span>
              </label>

              {nameFeedback && <FeedbackMessage feedback={nameFeedback} />}

              <button
                type="submit"
                disabled={nameSaving || name.trim() === (user.name ?? "")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {nameSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Сохранить имя
              </button>
            </form>
          </section>

          {/* Пароль */}
          <section className="surface animate-fade-up p-6">
            <div className="mb-5 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-semibold">
                  {user.hasPassword ? "Смена пароля" : "Задать пароль"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {user.hasPassword
                    ? "Регулярно обновляйте пароль"
                    : "Сейчас вход возможен без пароля — задайте его"}
                </p>
              </div>
            </div>

            <form onSubmit={savePassword} className="space-y-4">
              {user.hasPassword && (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Текущий пароль</span>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="field pl-10"
                      placeholder="Текущий пароль"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </label>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Новый пароль</span>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="field pl-10"
                    placeholder="Минимум 6 символов"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Повторите пароль</span>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="field pl-10"
                    placeholder="Ещё раз новый пароль"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>
              </label>

              {passwordFeedback && <FeedbackMessage feedback={passwordFeedback} />}

              <button
                type="submit"
                disabled={passwordSaving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted disabled:opacity-50"
              >
                {passwordSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {user.hasPassword ? "Изменить пароль" : "Задать пароль"}
              </button>
            </form>
          </section>
        </div>

        {/* Смена email с подтверждением */}
        <section className="surface animate-fade-up p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-semibold">Смена email</h2>
              <p className="text-xs text-muted-foreground">
                Новый адрес вступит в силу после подтверждения по ссылке из письма
              </p>
            </div>
          </div>

          <form onSubmit={requestEmailChange} className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Новый email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="field pl-10"
                  placeholder="new@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Текущий пароль</span>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="password"
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  className="field pl-10"
                  placeholder="Подтвердите паролем"
                  autoComplete="current-password"
                  required
                  disabled={!user.hasPassword}
                />
              </div>
            </label>

            {!user.hasPassword && (
              <p className="text-xs text-amber-400 sm:col-span-2">
                Сначала задайте пароль в разделе «Безопасность» — смена email требует пароля.
              </p>
            )}

            {emailFeedback && (
              <div className="sm:col-span-2">
                <FeedbackMessage feedback={emailFeedback} />
              </div>
            )}

            {emailDevLink && (
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-sm sm:col-span-2">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Dev-режим: почта не настроена
                </p>
                <Link
                  href={emailDevLink}
                  className="break-all text-primary underline underline-offset-2"
                >
                  Открыть ссылку подтверждения
                </Link>
              </div>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={emailSaving || !user.hasPassword}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {emailSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Отправить подтверждение
              </button>
            </div>
          </form>
        </section>

        <p className="text-center text-xs text-muted-foreground">
          Каждый аккаунт видит только свои брифы, чаты, артефакты и метрики.
        </p>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="surface p-5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <p className="mt-2 truncate text-lg font-semibold tracking-tight" title={value}>
        {value}
      </p>
    </div>
  );
}

function FeedbackMessage({ feedback }: { feedback: NonNullable<Feedback> }) {
  const isSuccess = feedback.kind === "success";
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
        isSuccess
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          : "border-destructive/30 bg-destructive/10 text-destructive"
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{feedback.text}</span>
    </div>
  );
}
