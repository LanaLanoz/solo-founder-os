/**
 * Настройки регистрации.
 *
 * REGISTRATION_MODE:
 * - "open"   — свободная регистрация;
 * - "invite" — нужен код из REGISTRATION_INVITE_CODES;
 * - "closed" — регистрация полностью закрыта.
 *
 * Коды задаются через запятую, сравнение без учёта регистра.
 */
export type RegistrationMode = "open" | "invite" | "closed";

export function getRegistrationMode(): RegistrationMode {
  const raw = (process.env.REGISTRATION_MODE || "open").trim().toLowerCase();
  if (raw === "invite" || raw === "closed" || raw === "open") return raw;
  return "open";
}

export function isInviteCodeValid(code: string | null | undefined): boolean {
  const allowed = (process.env.REGISTRATION_INVITE_CODES || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.length === 0) return false;

  const normalized = (code || "").trim().toLowerCase();
  return allowed.includes(normalized);
}
