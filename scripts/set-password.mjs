#!/usr/bin/env node
/**
 * Устанавливает пароль существующему пользователю.
 *
 *   node scripts/set-password.mjs admin@local.dev
 *   node scripts/set-password.mjs admin@local.dev "новый-пароль"
 *
 * Если пароль не передан, генерируется случайный и печатается в консоль.
 * Перед запуском Prisma Client должен быть сгенерирован под текущую БД
 * (`npm run db:generate`), а dev-сервер на Windows лучше остановить.
 */
import { randomBytes, scryptSync } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { loadEnv } from "./env.mjs";

// Загружаем .env для standalone-запуска (Next.js делает это сам).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const [emailArg, passwordArg] = process.argv.slice(2);

if (!emailArg) {
  console.error('Использование: node scripts/set-password.mjs <email> ["пароль"]');
  process.exit(1);
}

const email = emailArg.toLowerCase();
const password = passwordArg || randomBytes(12).toString("base64url");

if (password.length < 6) {
  console.error("Пароль должен быть не короче 6 символов.");
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  await prisma.user.update({
    where: { email },
    data: { password: hashPassword(password) },
  });

  console.log(`Пароль обновлён для ${email}`);
  console.log(`Пароль: ${password}`);
} catch (error) {
  if (error?.code === "P2025") {
    console.error(`Пользователь ${email} не найден.`);
  } else {
    console.error("Не удалось обновить пароль:", error?.message || error);
  }
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
