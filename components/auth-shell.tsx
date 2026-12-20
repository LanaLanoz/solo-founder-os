import Link from "next/link";
import { Bot, ClipboardCheck, LineChart, Sparkles } from "lucide-react";

const FEATURES = [
  { icon: Bot, title: "6 AI-советников", text: "CFO, CPO, CMO, CTO, COO и Risk — всегда под рукой." },
  { icon: ClipboardCheck, title: "Бриф за 3 минуты", text: "7 вопросов, которые знают о бизнесе всё нужное." },
  { icon: LineChart, title: "Метрики и отчёты", text: "MRR, расходы, runway и NPS в одном дашборде." },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-border/60 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
        </div>

        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl brand-gradient text-sm font-bold text-white shadow-lg shadow-primary/30">
            S
          </span>
          <span className="text-lg font-semibold tracking-tight">Solo Founder OS</span>
        </Link>

        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/50 px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Операционная система для соло-основателя
          </span>
          <h2 className="mt-5 text-4xl font-bold leading-tight tracking-tight">
            Ведите бизнес <span className="text-gradient">системно</span>, а не в одиночку.
          </h2>
          <p className="mt-4 text-muted-foreground">
            AI-команда, бриф и метрики собраны в одном месте — чтобы принимать решения быстрее.
          </p>

          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <li key={f.title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-medium">{f.title}</div>
                    <div className="text-sm text-muted-foreground">{f.text}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          © {new Date().getFullYear()} Solo Founder OS
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm animate-fade-up">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl brand-gradient text-sm font-bold text-white">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight">Solo Founder OS</span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>

          <div className="mt-8">{children}</div>

          <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
        </div>
      </main>
    </div>
  );
}
