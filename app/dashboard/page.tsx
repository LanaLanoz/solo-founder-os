"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import {
  DollarSign,
  TrendingDown,
  Hourglass,
  Smile,
  Users,
  Wallet,
  Boxes,
  Megaphone,
  Terminal,
  Settings,
  ShieldAlert,
  ArrowRight,
  Pencil,
  Download,
  CheckCircle2,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";

const AGENTS: {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  bg: string;
  fg: string;
}[] = [
  { id: "cfo", title: "CFO", description: "Финансы, метрики, unit-экономика", icon: Wallet, bg: "bg-emerald-500/10", fg: "text-emerald-400" },
  { id: "cpo", title: "CPO", description: "Продукт, стратегия, UX", icon: Boxes, bg: "bg-sky-500/10", fg: "text-sky-400" },
  { id: "cmo", title: "CMO", description: "Маркетинг, клиенты, воронки", icon: Megaphone, bg: "bg-fuchsia-500/10", fg: "text-fuchsia-400" },
  { id: "cto", title: "CTO", description: "Технологии, архитектура, DevOps", icon: Terminal, bg: "bg-amber-500/10", fg: "text-amber-400" },
  { id: "coo", title: "COO", description: "Операции, процессы, продуктивность", icon: Settings, bg: "bg-orange-500/10", fg: "text-orange-400" },
  { id: "risk", title: "Risk", description: "Анализ рисков и сценарии", icon: ShieldAlert, bg: "bg-rose-500/10", fg: "text-rose-400" },
];

const BRIEF_KEYS = [
  "businessName",
  "valueProposition",
  "targetAudience",
  "mainPain",
  "revenueModel",
  "currentStage",
  "goalsShortTerm",
] as const;

const BRIEF_LABELS: Record<(typeof BRIEF_KEYS)[number], string> = {
  businessName: "Название бизнеса",
  valueProposition: "Ценность продукта",
  targetAudience: "Целевая аудитория",
  mainPain: "Проблема клиента",
  revenueModel: "Модель монетизации",
  currentStage: "Стадия проекта",
  goalsShortTerm: "Цель на 3 месяца",
};

type Metric = {
  id?: string;
  createdAt?: string;
  mrr?: number | null;
  expenses?: number | null;
  runway?: number | null;
  nps?: number | null;
  customers?: number | null;
};

type Brief = Record<string, string | null> | null;

function money(n?: number | null) {
  if (n == null) return "—";
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

function change(cur?: number | null, prev?: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

function Sparkline({ data, stroke }: { data: number[]; stroke: string }) {
  if (data.length < 2) {
    return <div className="h-9 w-24 rounded bg-muted/40" />;
  }
  const w = 120;
  const h = 36;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24" preserveAspectRatio="none">
      <polygon points={`0,${h} ${points.join(" ")} ${w},${h}`} fill={stroke} opacity="0.12" />
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DeltaBadge({ value, invert }: { value: number | null; invert?: boolean }) {
  if (value == null) {
    return <span className="text-xs text-muted-foreground">нет истории</span>;
  }
  const up = value >= 0;
  const good = invert ? !up : up;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        good ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
      }`}
    >
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  bg,
  fg,
  delta,
  invert,
  spark,
  stroke,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  bg: string;
  fg: string;
  delta?: number | null;
  invert?: boolean;
  spark: number[];
  stroke: string;
}) {
  return (
    <div className="surface surface-hover relative overflow-hidden p-5">
      <div className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full ${bg} blur-2xl`} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${fg}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="relative mt-3 flex items-end justify-between gap-2">
        <DeltaBadge value={delta ?? null} invert={invert} />
        <Sparkline data={spark} stroke={stroke} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [brief, setBrief] = useState<Brief>(null);
  const [hasBrief, setHasBrief] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ mrr: "", expenses: "", runway: "", nps: "", customers: "" });
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    );
  }, []);

  useEffect(() => {
    (async () => {
      const [mRes, bRes] = await Promise.all([fetch("/api/metrics"), fetch("/api/brief")]);
      if (mRes.status === 401 || bRes.status === 401) {
        router.push("/login");
        return;
      }
      if (mRes.ok) {
        const j = await mRes.json();
        setMetric(j.metric);
        setMetrics(j.metrics || []);
      }
      if (bRes.ok) {
        const j = await bRes.json();
        setHasBrief(!!j.found);
        setBrief(j.found ? (j.data as Brief) : null);
      }
      setLoading(false);
    })();
  }, [router]);

  const saveMetrics = async () => {
    const body: Record<string, number> = {};
    if (form.mrr) body.mrr = Number(form.mrr);
    if (form.expenses) body.expenses = Number(form.expenses);
    if (form.runway) body.runway = Number(form.runway);
    if (form.nps) body.nps = Number(form.nps);
    if (form.customers) body.customers = Number(form.customers);
    const res = await fetch("/api/metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const j = await res.json();
      setMetric(j.metric);
      setMetrics((prev) => [j.metric, ...prev].slice(0, 30));
      setEditing(false);
      setForm({ mrr: "", expenses: "", runway: "", nps: "", customers: "" });
    }
  };

  const startEdit = () => {
    if (!editing && metric) {
      setForm({
        mrr: metric.mrr != null ? String(metric.mrr) : "",
        expenses: metric.expenses != null ? String(metric.expenses) : "",
        runway: metric.runway != null ? String(metric.runway) : "",
        nps: metric.nps != null ? String(metric.nps) : "",
        customers: metric.customers != null ? String(metric.customers) : "",
      });
    }
    setEditing((v) => !v);
  };

  const prev = metrics[1];
  const chrono = useMemo(() => metrics.slice().reverse(), [metrics]);
  const mrrSpark = chrono.map((m) => m.mrr).filter((v): v is number => v != null);
  const expSpark = chrono.map((m) => m.expenses).filter((v): v is number => v != null);
  const runwaySpark = chrono.map((m) => m.runway).filter((v): v is number => v != null);
  const npsSpark = chrono.map((m) => m.nps).filter((v): v is number => v != null);

  const filledBrief = brief ? BRIEF_KEYS.filter((k) => (brief[k] ?? "").trim().length > 0).length : 0;
  const briefPercent = Math.round((filledBrief / BRIEF_KEYS.length) * 100);

  const mrr = metric?.mrr ?? null;
  const expenses = metric?.expenses ?? null;
  const net = mrr != null && expenses != null ? mrr - expenses : null;
  const maxBar = Math.max(mrr ?? 0, expenses ?? 0, 1);

  const downloadReport = () => {
    const lines = [
      "# Отчёт Solo Founder OS",
      `Дата: ${new Date().toLocaleString("ru-RU")}`,
      "",
      "## Метрики",
      `- MRR: ${metric?.mrr ?? "—"}`,
      `- Расходы/мес: ${metric?.expenses ?? "—"}`,
      `- Runway: ${metric?.runway ?? "—"} мес`,
      `- NPS: ${metric?.nps ?? "—"}`,
      `- Клиенты: ${metric?.customers ?? "—"}`,
      "",
      "## Бриф основателя",
    ];
    if (brief) {
      for (const key of BRIEF_KEYS) {
        const value = brief[key];
        if (value) lines.push(`- **${key}**: ${value}`);
      }
    } else {
      lines.push("Бриф не заполнен.");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solo-founder-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen">
      <AppHeader active="dashboard" />

      <main className="mx-auto w-full max-w-7xl space-y-10 px-4 py-8 sm:py-12">
        {/* Hero */}
        <section className="animate-fade-up">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {today || "Сегодня"}
                </span>
                {hasBrief === false && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
                    Бриф не заполнен
                  </span>
                )}
                {hasBrief && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Бриф заполнен
                  </span>
                )}
              </div>
              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                {brief?.businessName ? (
                  <>
                    Привет, <span className="text-gradient">{brief.businessName}</span>
                  </>
                ) : (
                  <>
                    Ваш <span className="text-gradient">командный центр</span>
                  </>
                )}
              </h1>
              <p className="mt-2 max-w-xl text-muted-foreground">
                Метрики, бриф и шесть AI-советников — в одном рабочем пространстве.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={downloadReport}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/60 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                <Download className="h-4 w-4" />
                Отчёт .md
              </button>
              {hasBrief === false ? (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90"
                >
                  <ClipboardList className="h-4 w-4" />
                  Заполнить бриф
                </Link>
              ) : (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90"
                >
                  <Pencil className="h-4 w-4" />
                  Редактировать бриф
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Metrics */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Ключевые метрики</h2>
            <button
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-primary transition-colors hover:bg-primary/10"
            >
              <Pencil className="h-3.5 w-3.5" />
              {editing ? "Отмена" : "Обновить"}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="MRR"
              value={money(metric?.mrr)}
              icon={DollarSign}
              bg="bg-emerald-500/10"
              fg="text-emerald-400"
              delta={change(metric?.mrr, prev?.mrr)}
              spark={mrrSpark}
              stroke="#34d399"
            />
            <MetricCard
              label="Расходы / мес"
              value={money(metric?.expenses)}
              icon={TrendingDown}
              bg="bg-rose-500/10"
              fg="text-rose-400"
              delta={change(metric?.expenses, prev?.expenses)}
              invert
              spark={expSpark}
              stroke="#fb7185"
            />
            <MetricCard
              label="Runway"
              value={metric?.runway != null ? `${metric.runway} мес` : "—"}
              icon={Hourglass}
              bg="bg-amber-500/10"
              fg="text-amber-400"
              delta={change(metric?.runway, prev?.runway)}
              spark={runwaySpark}
              stroke="#fbbf24"
            />
            <MetricCard
              label="NPS"
              value={metric?.nps != null ? String(metric.nps) : "—"}
              icon={Smile}
              bg="bg-sky-500/10"
              fg="text-sky-400"
              delta={change(metric?.nps, prev?.nps)}
              spark={npsSpark}
              stroke="#38bdf8"
            />
          </div>

          {editing && (
            <div className="surface animate-fade-up grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  ["mrr", "MRR, $"],
                  ["expenses", "Расходы, $"],
                  ["runway", "Runway, мес"],
                  ["nps", "NPS"],
                  ["customers", "Клиенты"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={form[key]}
                    onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                    className="field"
                  />
                </label>
              ))}
              <div className="sm:col-span-2 lg:col-span-5">
                <button
                  onClick={saveMetrics}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Сохранить снимок метрик
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Balance + brief widgets */}
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="surface p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Финансовый баланс</h2>
                <p className="text-sm text-muted-foreground">Доходы против расходов за текущий снимок</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  net == null
                    ? "bg-muted text-muted-foreground"
                    : net >= 0
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-rose-500/10 text-rose-400"
                }`}
              >
                {net == null ? "—" : `${net >= 0 ? "+" : "−"}${money(Math.abs(net))}`}
              </span>
            </div>

            <div className="mt-6 space-y-5">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Wallet className="h-4 w-4 text-emerald-400" /> Доход (MRR)
                  </span>
                  <span className="font-medium">{money(mrr)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${mrr != null ? Math.max((mrr / maxBar) * 100, 2) : 0}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <TrendingDown className="h-4 w-4 text-rose-400" /> Расходы
                  </span>
                  <span className="font-medium">{money(expenses)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${expenses != null ? Math.max((expenses / maxBar) * 100, 2) : 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/60 pt-5 text-sm sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">Прибыль / мес</div>
                <div className={`mt-0.5 font-semibold ${net != null && net < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                  {net == null ? "—" : money(net)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Клиенты</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-semibold">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  {metric?.customers != null ? metric.customers : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Runway</div>
                <div className="mt-0.5 font-semibold">
                  {metric?.runway != null ? `${metric.runway} мес` : "—"}
                </div>
              </div>
            </div>
          </div>

          <div className="surface flex flex-col p-6">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <ClipboardList className="h-4 w-4 text-primary" />
              Бриф основателя
            </div>
            <div className="mt-3 text-3xl font-semibold tracking-tight">{briefPercent}%</div>
            <p className="mt-1 text-sm text-muted-foreground">
              {filledBrief} из {BRIEF_KEYS.length} ключевых ответов заполнено
            </p>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full brand-gradient transition-all duration-500"
                style={{ width: `${Math.max(briefPercent, 3)}%` }}
              />
            </div>

            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {BRIEF_KEYS.slice(0, 5).map((key) => {
                const done = (brief?.[key] ?? "").trim().length > 0;
                return (
                  <li key={key} className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${done ? "text-emerald-400" : "text-muted-foreground/40"}`}
                    />
                    <span className={done ? "text-foreground" : ""}>{BRIEF_LABELS[key]}</span>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/onboarding"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              {hasBrief ? "Открыть бриф" : "Заполнить бриф"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Agents */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">AI-агенты</h2>
            <span className="text-sm text-muted-foreground">6 специалистов с доступом к брифу</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <Link
                  key={agent.id}
                  href={`/agents/${agent.id}`}
                  className="group surface surface-hover flex flex-col p-5"
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${agent.bg} ${agent.fg}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold leading-none">{agent.title}</h3>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{agent.description}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Открыть чат</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* History */}
        {metrics.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">История метрик</h2>
            <div className="surface overflow-hidden">
              <div className="max-h-[360px] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-card/95 text-left backdrop-blur">
                    <tr className="border-b border-border/60 text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Дата</th>
                      <th className="px-4 py-3 font-medium">MRR</th>
                      <th className="px-4 py-3 font-medium">Расходы</th>
                      <th className="px-4 py-3 font-medium">Runway</th>
                      <th className="px-4 py-3 font-medium">NPS</th>
                      <th className="px-4 py-3 font-medium">Клиенты</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m, i) => (
                      <tr key={m.id || i} className="border-b border-border/40 transition-colors last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-3 text-muted-foreground">
                          {m.createdAt ? new Date(m.createdAt).toLocaleDateString("ru-RU") : "—"}
                        </td>
                        <td className="px-4 py-3">{money(m.mrr)}</td>
                        <td className="px-4 py-3">{money(m.expenses)}</td>
                        <td className="px-4 py-3">{m.runway != null ? `${m.runway} мес` : "—"}</td>
                        <td className="px-4 py-3">{m.nps != null ? m.nps : "—"}</td>
                        <td className="px-4 py-3">{m.customers != null ? m.customers : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {loading && (
          <p className="text-center text-sm text-muted-foreground">Загрузка данных…</p>
        )}
      </main>
    </div>
  );
}
