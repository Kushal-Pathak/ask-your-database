import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET = "http://127.0.0.1:8000" } = loadEnv(mode, import.meta.dirname, "API_PROXY_TARGET");

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    server: {
      proxy: {
        "^/agent/sql(?:\\?|$)": { target: API_PROXY_TARGET, changeOrigin: true },
      },
    },
  };
});
