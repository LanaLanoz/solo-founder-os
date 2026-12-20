"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Sparkles,
  Users,
  Target,
  Wallet,
  Rocket,
  Flag,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Compass,
  type LucideIcon,
} from "lucide-react";

type BriefForm = Record<string, string>;

type Question = {
  key: string;
  label: string;
  hint: string;
  placeholder: string;
  icon: LucideIcon;
  required?: boolean;
};

// 7 ключевых вопросов брифа основателя.
const QUESTIONS: Question[] = [
  {
    key: "businessName",
    label: "Как называется ваш бизнес?",
    hint: "Рабочее название проекта — можно изменить позже.",
    placeholder: "Например: SoloShop",
    icon: Building2,
    required: true,
  },
  {
    key: "valueProposition",
    label: "Что вы делаете и какую ценность даёте?",
    hint: "Одно-два предложения: что за продукт и почему он полезен.",
    placeholder: "Помогаем малому бизнесу принимать решения на основе данных…",
    icon: Sparkles,
    required: true,
  },
  {
    key: "targetAudience",
    label: "Кто ваши клиенты?",
    hint: "Опишите портрет аудитории: кто, где, чем занимается.",
    placeholder: "Соло-основатели и небольшие команды в SaaS…",
    icon: Users,
    required: true,
  },
  {
    key: "mainPain",
    label: "Какую проблему вы решаете?",
    hint: "Главная «боль» клиента, которую закрывает продукт.",
    placeholder: "Не хватает времени и экспертизы, чтобы вести бизнес системно…",
    icon: Target,
    required: true,
  },
  {
    key: "revenueModel",
    label: "Как вы зарабатываете?",
    hint: "Модель монетизации: подписка, разовые продажи, комиссия и т.д.",
    placeholder: "Подписка $19/мес, есть бесплатный тариф…",
    icon: Wallet,
    required: false,
  },
  {
    key: "currentStage",
    label: "На какой стадии проект?",
    hint: "Это помогает агенту давать советы под ваш этап.",
    placeholder: "Идея / прототип / MVP / первые продажи / рост",
    icon: Rocket,
    required: false,
  },
  {
    key: "goalsShortTerm",
    label: "Главная цель на 3 месяца?",
    hint: "Один конкретный измеримый результат, к которому идёте.",
    placeholder: "Например: 20 платящих клиентов и $500 MRR",
    icon: Flag,
    required: false,
  },
];

const TOTAL_STEPS = QUESTIONS.length;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<BriefForm>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/brief");
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.ok) {
          const json = await res.json();
          if (json.found && json.data) {
            const data: BriefForm = {};
            for (const q of QUESTIONS) data[q.key] = json.data[q.key] ?? "";
            setForm(data);
          }
        }
      } catch {
        // Начнём с пустой формы
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const q = QUESTIONS[step];
  const QuestionIcon = q.icon;
  const value = form[q.key] ?? "";
  const isLast = step === TOTAL_STEPS - 1;
  const canNext = !q.required || value.trim().length >= 3;

  const answeredCount = useMemo(
    () => QUESTIONS.filter((item) => (form[item.key] ?? "").trim().length > 0).length,
    [form],
  );
  const progress = Math.round((answeredCount / TOTAL_STEPS) * 100);

  const setCurrent = (v: string) => setForm((prev) => ({ ...prev, [q.key]: v }));

  const save = async (redirect = true) => {
    setSaving(true);
    setError("");
    try {
      const payload: BriefForm = {};
      for (const item of QUESTIONS) payload[item.key] = form[item.key] ?? "";
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Не удалось сохранить бриф");
      }
      if (redirect) {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const next = () => {
    if (!canNext) return;
    if (isLast) void save();
    else setStep((s) => s + 1);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Загрузка брифа…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg brand-gradient text-sm font-bold text-white">
              S
            </span>
            <span className="font-semibold tracking-tight">Solo Founder OS</span>
          </Link>
          <Link
            href="/dashboard"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Пропустить →
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[320px_1fr] lg:py-16">
        {/* Левая колонка: прогресс и список вопросов */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="surface p-6">
            <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Compass className="h-4 w-4 text-primary" />
              Бриф основателя
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Познакомимся?</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              7 вопросов · ~3 минуты. Ответы подгружаются каждому AI-агенту.
            </p>

            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Заполнено</span>
                <span className="font-medium text-foreground">
                  {answeredCount} / {TOTAL_STEPS}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full brand-gradient transition-all duration-500"
                  style={{ width: `${Math.max(progress, 4)}%` }}
                />
              </div>
            </div>

            <ol className="mt-6 space-y-1">
              {QUESTIONS.map((item, i) => {
                const done = (form[item.key] ?? "").trim().length > 0;
                const active = i === step;
                const Icon = item.icon;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setStep(i)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
                        active
                          ? "bg-primary/10 text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs ${
                          done
                            ? "border-transparent bg-emerald-500/15 text-emerald-400"
                            : active
                              ? "border-primary/40 bg-primary/15 text-primary"
                              : "border-border text-muted-foreground"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* Правая колонка: текущий вопрос */}
        <section className="min-w-0">
          {/* Мобильный прогресс */}
          <div className="mb-5 flex items-center justify-between text-sm text-muted-foreground lg:hidden">
            <span>
              Вопрос {step + 1} из {TOTAL_STEPS}
            </span>
            <span>{progress}%</span>
          </div>

          <div className="surface animate-fade-up overflow-hidden" key={q.key}>
            <div className="border-b border-border/60 bg-gradient-to-r from-primary/10 to-transparent px-6 py-6 sm:px-8">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl brand-gradient text-white shadow-lg shadow-primary/20">
                  <QuestionIcon className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wider text-primary">
                    Шаг {step + 1} из {TOTAL_STEPS}
                  </div>
                  <h2 className="mt-1 text-xl font-semibold leading-snug sm:text-2xl">
                    {q.label}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted-foreground">{q.hint}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4 px-6 py-6 sm:px-8">
              <textarea
                id={q.key}
                value={value}
                onChange={(e) => setCurrent(e.target.value)}
                placeholder={q.placeholder}
                disabled={saving}
                rows={5}
                className="field min-h-[150px] resize-y text-base leading-relaxed"
                autoFocus
              />

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {q.required ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      Обязательный вопрос
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
                      Можно оставить пустым
                    </span>
                  )}
                </span>
                <span className={value.trim().length >= 3 ? "text-emerald-400" : ""}>
                  {value.trim().length} симв.
                </span>
              </div>

              {q.required && !canNext && value.length > 0 && (
                <p className="text-xs text-destructive">Напишите хотя бы 3 символа</p>
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0 || saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Назад
                </button>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => void save()}
                    disabled={saving}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    Сохранить и выйти
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    disabled={saving || !canNext}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-primary/30 disabled:pointer-events-none disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Сохранение…
                      </>
                    ) : isLast ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Сохранить бриф
                      </>
                    ) : (
                      <>
                        Далее
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 px-1 text-center text-xs text-muted-foreground lg:text-left">
            Все ответы можно изменить позже в разделе «Бриф».
          </p>
        </section>
      </main>
    </div>
  );
}
