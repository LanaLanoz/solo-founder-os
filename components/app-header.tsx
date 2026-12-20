"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { LayoutDashboard, FileText, ClipboardList, LogOut, ShieldCheck } from "lucide-react";

const NAV = [
  { href: "/dashboard", label: "Дашборд", icon: LayoutDashboard },
  { href: "/onboarding", label: "Бриф", icon: ClipboardList },
  { href: "/artifacts", label: "Артефакты", icon: FileText },
];

const ADMIN_NAV = { href: "/admin/invites", label: "Админка", icon: ShieldCheck };

export type AppHeaderSection = "dashboard" | "brief" | "artifacts" | "profile" | "admin";

export function AppHeader({ active }: { active: AppHeaderSection }) {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const navItems = isAdmin ? [...NAV, ADMIN_NAV] : NAV;

  const displayName =
    session?.user?.name?.trim() ||
    session?.user?.email?.split("@")[0] ||
    "Профиль";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg brand-gradient text-sm font-bold text-white shadow-lg shadow-primary/20">
            S
          </span>
          <span className="hidden font-semibold tracking-tight sm:block">Solo Founder OS</span>
        </Link>

        <nav className="flex items-center gap-1 rounded-xl border border-border/60 bg-card/50 p-1">
          {navItems.map((item) => {
            const isActive =
              (active === "dashboard" && item.href === "/dashboard") ||
              (active === "brief" && item.href === "/onboarding") ||
              (active === "artifacts" && item.href === "/artifacts") ||
              (active === "admin" && item.href === "/admin/invites");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/profile"
            aria-current={active === "profile" ? "page" : undefined}
            title="Личный кабинет"
            className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 text-sm transition-colors ${
              active === "profile"
                ? "border-primary/40 bg-primary/10 text-foreground"
                : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {initial}
            </span>
            <span className="hidden max-w-[140px] truncate font-medium md:inline">
              {displayName}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title="Выйти"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Выйти</span>
          </button>
        </div>
      </div>
    </header>
  );
}
