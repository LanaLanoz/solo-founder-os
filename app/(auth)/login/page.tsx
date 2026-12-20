import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

/**
 * Страница входа.
 *
 * Проверка «уже авторизован» идёт по БД (getSessionUser), а не по наличию
 * JWT: так протухший токен (после смены пароля/email/роли) не превращается
 * в петлю редиректов и пользователь видит форму.
 */
export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/");

  return <LoginForm />;
}
