import { defineConfig } from "vite";
import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";

function offlineServiceWorker(): Plugin {
  return {
    name: "hollowmere-offline-sw",
    generateBundle(_options, bundle) {
      const assets = [
        "/",
        "/index.html",
        "/manifest.webmanifest",
        "/icons/icon-180.png",
        "/icons/icon-192.png",
        "/icons/icon-512.png",
        ...Object.keys(bundle)
          .filter((name) => !name.endsWith(".map"))
          .map((name) => `/${name}`),
      ];
      const unique = [...new Set(assets)];
      const source = `const CACHE = "hollowmere-offline-v1";
const ASSETS = ${JSON.stringify(unique, null, 2)};
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match("/index.html"));
    }),
  );
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  plugins: [offlineServiceWorker()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes("phaser") ? "phaser" : undefined),
      },
    },
  },
});
