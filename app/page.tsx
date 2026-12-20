import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

/**
 * Точка входа: проверяет сессию и наличие брифа на сервере.
 * - нет сессии -> /login
 * - нет брифа -> /onboarding
 * - есть бриф -> /dashboard
 */
export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const brief = await prisma.founderBrief.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  redirect(brief ? "/dashboard" : "/onboarding");
}
