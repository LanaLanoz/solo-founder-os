import type { Metadata } from "next";
import "./globals.css";
import { AppSessionProvider } from "@/components/session-provider";

export const metadata: Metadata = {
  title: "Solo Founder OS — операционная система для соло-основателя",
  description:
    "AI-агенты (CFO, CPO, CMO, CTO, COO, Risk), бриф основателя, дашборд метрик и артефакты в одном месте.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className="dark">
      <body className="app-bg min-h-screen text-foreground antialiased" suppressHydrationWarning>
        <AppSessionProvider>{children}</AppSessionProvider>
      </body>
    </html>
  );
}
