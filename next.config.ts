import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // versão publicada, para o app aberto saber quando se atualizar
  env: { SZ_BUILD: process.env.WORKERS_CI_COMMIT_SHA ?? "" },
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
