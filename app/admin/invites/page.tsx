import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { AdminInvitesClient } from "@/components/admin-invites-client";

/** Серверная проверка роли: клиентская часть не успевает мигнуть не-админу. */
export default async function AdminInvitesPage() {
  const user = await getSessionUser();

  if (!user) redirect("/login?next=/admin/invites");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <AdminInvitesClient />;
}
