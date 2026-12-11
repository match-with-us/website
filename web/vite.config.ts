import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import compression from "compression";
import { type Connect, defineConfig, type Plugin } from "vite";

function compressDevAssets(): Plugin {
  return {
    name: "compress-dev-assets",
    configureServer({ middlewares }) {
      // The middleware uses Node HTTP request/response APIs. Its published
      // declarations specialize the handler to Express's extended interfaces.
      const compress = compression({
        filter: (_req, res) =>
          /^(?:text\/css|(?:text|application)\/javascript)\b/i.test(
            String(res.getHeader("Content-Type")),
          ),
      }) as Connect.NextHandleFunction;
      middlewares.use((req, res, next) => {
        if (req.method !== "GET" || req.url?.startsWith("/api/") || req.headers.range)
          return next();
        compress(req, res, next);
      });
    },
  };
}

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
    compressDevAssets(),
    tailwindcss(),
    tanstackStart({ spa: { enabled: true } }),
    react(),
  ],
});
