import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  nitro: true,

  tanstackStart: {
    server: {
      entry: "server",
    },
  },

  vite: {
    server: {
      port: 8081,
      proxy: {
        "/api/evanya": {
          target: "https://hirectx.com/evanya-dev/api",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/evanya/, ""),
          secure: false,
        },
      },
    },
  },
});