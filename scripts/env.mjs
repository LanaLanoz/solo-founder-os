import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Минимальный загрузчик .env / .env.local.
 * Значения из окружения (shell/CI/Vercel) имеют приоритет над файлами.
 */
export function loadEnv(root) {
  const values = {};

  for (const file of [".env", ".env.local"]) {
    let text = "";
    try {
      text = readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }

    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!match) continue;

      const key = match[1];
      let value = match[2].trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      } else {
        // Отрезаем inline-комментарий: VALUE # comment
        value = value.split(/\s+#/)[0].trim();
      }

      values[key] = value;
    }
  }

  for (const [key, value] of Object.entries(values)) {
    if (!(key in process.env)) process.env[key] = value;
  }
}
