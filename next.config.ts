import type { NextConfig } from "next";

import { HEADER_RULES } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // As instruções para agentes ficam no CLAUDE.md: não gerar AGENTS.md no `next dev`.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // Cabeçalhos de segurança em todas as rotas e os próprios do `/sw.js`.
  async headers() {
    return HEADER_RULES;
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
