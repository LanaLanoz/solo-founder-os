#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { loadEnv } from "./env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);

const prisma = new PrismaClient();
const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, tokenVersion: true } });
console.log(JSON.stringify(users, null, 2));
await prisma.$disconnect();
