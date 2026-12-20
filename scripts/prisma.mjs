#!/usr/bin/env node
/**
 * Обёртка над Prisma CLI.
 *
 * Каноническая схема (prisma/schema.prisma) — PostgreSQL для production.
 * Для локального SQLite-режима генерируется prisma/schema.sqlite.prisma
 * (provider = sqlite, без directUrl), и все команды Prisma запускаются с ней.
 *
 * Режим определяется по DATABASE_URL:
 *   file:...             -> SQLite  (db push, без миграций)
 *   postgres(ql)://...   -> PostgreSQL (migrate deploy/dev)
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

loadEnv(root);

const url = process.env.DATABASE_URL || "";
const isPostgres = /^postgres(ql)?:\/\//i.test(url);
const isSqlite = url === "" || /^file:/i.test(url);

if (!isPostgres && !isSqlite) {
  console.error(
    `[prisma] Неподдерживаемый DATABASE_URL: ${url}\n` +
      "Ожидается file:... (SQLite, локальная разработка) или postgresql://... (production)."
  );
  process.exit(1);
}

// Для генерации клиента Prisma нужны значения env-переменных datasource.
if (isSqlite) {
  process.env.DATABASE_URL ||= "file:./dev.db";
} else {
  process.env.DIRECT_URL ||= process.env.DATABASE_URL;
}

const canonicalSchema = path.join(root, "prisma", "schema.prisma");
let schemaPath = canonicalSchema;

if (isSqlite) {
  const source = readFileSync(canonicalSchema, "utf8");
  const datasourceRe = /datasource\s+db\s*\{[\s\S]*?\}/m;
  if (!datasourceRe.test(source)) {
    console.error("[prisma] Не удалось найти блок datasource db в prisma/schema.prisma");
    process.exit(1);
  }

  const sqliteSchema = source.replace(
    datasourceRe,
    'datasource db {\n  provider = "sqlite"\n  url      = env("DATABASE_URL")\n}'
  );

  schemaPath = path.join(root, "prisma", "schema.sqlite.prisma");
  writeFileSync(
    schemaPath,
    "// AUTO-GENERATED from prisma/schema.prisma for local SQLite. Do not edit.\n" +
      sqliteSchema +
      "\n"
  );
}

const args = process.argv.slice(2);
if (args.length === 0) args.push("generate");

if (isSqlite && args[0] === "migrate") {
  const hint =
    process.env.NODE_ENV === "production"
      ? "Production требует PostgreSQL: задайте DATABASE_URL=postgresql://... и DIRECT_URL=..."
      : "Локально используется SQLite: запустите `npm run db:push`.";
  console.error(
    `[prisma] Миграции поддерживаются только для PostgreSQL.\n${hint}`
  );
  process.exit(1);
}

const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
const result = spawnSync(
  process.execPath,
  [prismaCli, ...args, "--schema", schemaPath],
  { cwd: root, env: process.env, stdio: "inherit" }
);

process.exit(result.status ?? 1);
