import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

function canonicalDevEntry(origin: URL): Plugin {
  return {
    name: "canonical-dev-entry",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url ?? "/";
        const host = req.headers.host;
        const navigation = req.headers.accept?.includes("text/html") && !path.startsWith("/api/");
        const login = path.startsWith("/api/v1/auth/login/");
        if (
          (req.method === "GET" || req.method === "HEAD") &&
          host &&
          host !== origin.host &&
          /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) &&
          (navigation || login) &&
          path.startsWith("/")
        ) {
          res.writeHead(302, { Location: origin.origin + path, "Cache-Control": "no-store" });
          res.end();
          return;
        }
        next();
      });
    },
  };
}

const devOrigin = new URL(process.env.MATCH_DEV_APP_ORIGIN ?? "http://localhost:5173");
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    allowedHosts: [devOrigin.hostname],
    proxy: { "/api": { target: process.env.MWU_API_ORIGIN ?? "http://127.0.0.1:8080" } },
  },
  preview: { host: "127.0.0.1" },
  plugins: [
    canonicalDevEntry(devOrigin),
    tailwindcss(),
    tanstackStart({ spa: { enabled: true } }),
    react(),
  ],
});
