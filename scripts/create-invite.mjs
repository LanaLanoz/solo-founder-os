#!/usr/bin/env node
/**
 * Создаёт инвайт-код из консоли (полезно до появления первого админа).
 *
 *   node scripts/create-invite.mjs
 *   node scripts/create-invite.mjs "для Марии" 5 30
 *
 * Аргументы: заметка, лимит использований (1), срок в днях (30, 0 = бессрочно).
 */
import { randomInt } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { loadEnv } from "./env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function block(length) {
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return result;
}

function generateCode() {
  return `SOLO-${block(4)}-${block(4)}`;
}

const [noteArg, maxUsesArg, daysArg] = process.argv.slice(2);

const maxUses = Number.parseInt(maxUsesArg || "1", 10);
const days = Number.parseInt(daysArg || "30", 10);

if (!Number.isFinite(maxUses) || maxUses < 1) {
  console.error("Лимит использований должен быть числом ≥ 1.");
  process.exit(1);
}
if (!Number.isFinite(days) || days < 0) {
  console.error("Срок в днях должен быть числом ≥ 0 (0 — бессрочно).");
  process.exit(1);
}

const expiresAt = days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null;
const prisma = new PrismaClient();

try {
  const invite = await prisma.inviteCode.create({
    data: {
      code: generateCode(),
      note: noteArg || null,
      maxUses,
      expiresAt,
    },
  });

  console.log(`Код: ${invite.code}`);
  console.log(`Лимит: ${invite.maxUses}`);
  console.log(
    `Действует до: ${expiresAt ? expiresAt.toISOString().slice(0, 10) : "бессрочно"}`
  );
} catch (error) {
  console.error("Не удалось создать код:", error?.message || error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
