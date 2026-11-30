import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type ConfigEnv } from "vite";
import { validateApiBase, validateVercelApiBase } from "./src/lib/api-base";

const config = defineConfig({
  nitro: true,
  tanstackStart: {
    server: {
      entry: "server",
    },
  },
  vite: { server: { port: 8081 } },
});

export default function evanyaConfig(env: ConfigEnv) {
  const apiBase = validateApiBase(
    loadEnv(env.mode, process.cwd(), "VITE_").VITE_API_BASE_URL,
    env.command === "serve",
  );
  validateVercelApiBase(apiBase, process.env.VERCEL_ENV);
  return config(env);
}
