import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Пакеты, которые не нужно бандлить на сервере.
  // ВАЖНО: не добавлять сюда "ai" — его клиентский сабпас "ai/react"
  // должен собираться тем же бандлером, что и React, иначе при SSR
  // возникает "Invalid hook call" (две копии React).
  serverExternalPackages: ["openai"],
};

export default nextConfig;
