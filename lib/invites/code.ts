/**
 * Генерация инвайт-кодов вида SOLO-ABCD-2345.
 * Алфавит без похожих символов (0/O, 1/I/L), чтобы код было легко продиктовать.
 */
import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function block(length: number): string {
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return result;
}

export function generateInviteCode(): string {
  return `SOLO-${block(4)}-${block(4)}`;
}

export function normalizeInviteCode(code: string | null | undefined): string {
  return (code || "").trim().toUpperCase();
}
