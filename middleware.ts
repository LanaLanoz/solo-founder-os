import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Middleware защищает только приватные маршруты.
 *
 * Проверка «уже вошёл — не пускать на /login» намеренно живёт в самой
 * странице входа (server component): middleware работает в Edge без доступа
 * к БД и не может сверить tokenVersion. Иначе протухший JWT (после смены
 * пароля, email или роли) давал бы петлю редиректов: / → /login → / → …
 */
export default auth((req) => {
  const { pathname, search } = req.nextUrl;

  // Публичные страницы входа/регистрации middleware не трогает.
  if (pathname === "/login" || pathname === "/register") return;

  if (!req.auth?.user) {
    const loginUrl = new URL("/login", req.nextUrl);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return Response.redirect(loginUrl);
  }
});

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/agents/:path*",
    "/artifacts/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
