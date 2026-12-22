import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

/** Puts the whole app into one HTML file for the preview, so it has nothing else to load. */
const oneFile = (): Plugin => ({
  name: "one-file",
  enforce: "post",
  generateBundle(_options, bundle) {
    const page = bundle["index.html"];
    if (page?.type !== "asset") return;
    let html = String(page.source).replace(/<link[^>]+(icons\/|modulepreload)[^>]*>\s*/g, "");
    let script = "";
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type === "chunk") { script += file.code.replace(/__VITE_PRELOAD__\w*/g, "void 0").replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--"); html = html.replace(/<script type="module"[^>]*><\/script>\s*/, ""); delete bundle[name]; }
      else if (name.endsWith(".css")) { html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(file.source)}</style>`); delete bundle[name]; }
    }
    page.source = html.replace("</body>", () => `<script type="module">${script}</script>\n</body>`);
  },
});

// `--mode preview` builds a plain website without the offline worker, for places that do not allow one.
export default defineConfig(({ mode }) => ({
  base: "./",
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === "preview" ? [oneFile()] : []),
    VitePWA({
      disable: mode === "preview",
      // "prompt": never reload by itself, so an update cannot interrupt a workout.
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["icons/*.png"],
      manifest: {
        name: "Level Up",
        short_name: "Level Up",
        description: "Workouts, food, mobility and self-care, with a pixel coach.",
        display: "standalone",
        orientation: "portrait",
        start_url: "./",
        scope: "./",
        background_color: "#141019",
        theme_color: "#141019",
        categories: ["fitness", "health", "lifestyle"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,woff2,svg}"],
        maximumFileSizeToCacheInBytes: 4_000_000,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/\.ics$/], // the calendar file must open as itself
      },
    }),
  ],
  build: { outDir: mode === "preview" ? "dist-preview" : "dist", target: "es2022", ...(mode === "preview" ? { assetsInlineLimit: 1_000_000, copyPublicDir: false, rolldownOptions: { output: { codeSplitting: false } } } : {}) },
  test: { environment: "node", include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"] },
}));
