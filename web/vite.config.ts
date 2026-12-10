import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { proxy: { "/api": { target: process.env.MWU_API_ORIGIN ?? "http://127.0.0.1:8080" } } },
  preview: { host: "127.0.0.1" },
  plugins: [tailwindcss(), tanstackStart({ spa: { enabled: true } }), react()],
});
