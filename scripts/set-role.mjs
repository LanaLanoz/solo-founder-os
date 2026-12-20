#!/usr/bin/env node
/**
 * Выдаёт или забирает роль администратора, опционально устанавливает пароль.
 *
 *   node scripts/set-role.mjs me@example.com ADMIN
 *   node scripts/set-role.mjs me@example.com USER
 *   node scripts/set-role.mjs me@example.com ADMIN --password NewPass123
 *
 * Увеличивает tokenVersion, поэтому пользователю нужно войти заново —
 * так новая роль гарантированно попадёт в JWT.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { loadEnv } from "./env.mjs";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** Хэширует пароль (scrypt) в формате salt:hash. */
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);

const args = process.argv.slice(2);
const emailArg = args[0];
const roleArg = args[1];
const passwordArg = args.find((a) => a.startsWith("--password="))
  ? args.find((a) => a.startsWith("--password="))?.split("=").slice(1).join("=")
  : null;

if (!emailArg || !roleArg) {
  console.error('Использование: node scripts/set-role.mjs <email> <USER|ADMIN> [--password=<пароль>]');
  process.exit(1);
}

const role = roleArg.trim().toUpperCase();
if (role !== "USER" && role !== "ADMIN") {
  console.error("Роль должна быть USER или ADMIN.");
  process.exit(1);
}

if (passwordArg && passwordArg.length < 6) {
  console.error("Пароль должен быть не менее 6 символов.");
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  const updateData = {
    role,
    tokenVersion: { increment: 1 },
  };

  // Если задан пароль — хэшируем и сохраняем.
  if (passwordArg) {
    updateData.password = hashPassword(passwordArg);
  }

  const user = await prisma.user.update({
    where: { email: emailArg.trim().toLowerCase() },
    data: updateData,
    select: { email: true, role: true },
  });

  console.log(`Email: ${user.email}`);
  console.log(`Роль: ${user.role}`);
  console.log(`tokenVersion: увеличен`);
  if (passwordArg) {
    console.log("Пароль установлен.");
  }
  console.log("Пользователю нужно войти заново, чтобы роль применилась.");
} catch (error) {
  if (error?.code === "P2025") {
    console.error(`Пользователь ${emailArg} не найден.`);
  } else {
    console.error("Не удалось изменить роль:", error?.message || error);
  }
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
