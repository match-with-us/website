import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import tailwindcss from "@tailwindcss/vite";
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

function goDocuments(): Plugin {
  return {
    name: "go-documents",
    configureServer(server) {
      // In a local checkout the Go server reads the same built fragments that
      // ship in the binary. Recompile static markup along with component edits.
      const documents = process.env.MWU_DOCUMENT_DIR;
      if (documents) {
        let rebuild = Promise.resolve();
        server.watcher.on("change", (file) => {
          if (!file.includes("/src/") || !/\.tsx?$/.test(file)) return;
          rebuild = rebuild
            .then(async () => {
              await promisify(execFile)("bun", ["scripts/documents.tsx", documents]);
              server.ws.send({ type: "full-reload" });
            })
            .catch((error) => server.config.logger.error(String(error)));
        });
      }
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "/";
        const path = url.split("?")[0];
        if (
          !["GET", "HEAD"].includes(req.method ?? "") ||
          /^\/(?:api|assets|src|node_modules|@[^/]*|__[^/]*|font-licenses|licenses)(?:\/|$)/.test(
            path,
          ) ||
          path === "/favicon.ico" ||
          path === "/robots.txt"
        )
          return next();
        try {
          const headers = new Headers();
          for (const name of ["cookie", "accept-language", "accept"]) {
            const value = req.headers[name];
            if (typeof value === "string") headers.set(name, value);
          }
          const target = new URL(process.env.MWU_API_ORIGIN ?? "http://127.0.0.1:8080");
          target.pathname = path;
          target.search = url.includes("?") ? url.slice(url.indexOf("?")) : "";
          const response = await fetch(target, { headers, redirect: "manual", method: req.method });
          for (const name of [
            "cache-control",
            "vary",
            "location",
            "content-type",
            "content-language",
          ]) {
            const value = response.headers.get(name);
            if (value) res.setHeader(name, value);
          }
          res.statusCode = response.status;
          if (req.method === "HEAD" || (response.status >= 300 && response.status < 400)) {
            res.end();
            return;
          }
          const html = (await response.text()).replace(
            /<!--assets-->[\s\S]*?<!--\/assets-->/,
            "<!--assets-->" +
              '<link rel="stylesheet" href="/src/styles/theme.css?direct"><link rel="stylesheet" href="/src/styles/fonts.css?direct"><link rel="stylesheet" href="/src/styles/typeset.css?direct"><script type="module" src="/src/document/client.tsx"></script>' +
              "<!--/assets-->",
          );
          res.end(await server.transformIndexHtml(url, html));
        } catch (error) {
          next(error);
        }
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
  build: { outDir: "dist/client", emptyOutDir: true },
  preview: { host: "127.0.0.1" },
  plugins: [
    canonicalDevEntry(devOrigin),
    compressDevAssets(),
    tailwindcss(),
    goDocuments(),
    react(),
  ],
});
