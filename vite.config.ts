/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

// The production web build goes to www/ — that is the folder both the
// Capacitor Android wrapper (webDir) and the Electron main process load.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null, // we register manually in src/pwa.ts
      includeAssets: ["icon.png", "pwa-192.png", "pwa-512.png"],
      manifest: {
        name: "Medicine Tracker",
        short_name: "Medicines",
        description: "Offline-first medication tracker for Ammi Jee",
        lang: "en",
        theme_color: "#2563eb",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "./",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "pwa-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        navigateFallback: "index.html",
        globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2}"],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    outDir: "www",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  server: {
    watch: {
      // This machine's fs.watch is unreliable (misses events and can crash
      // with EBUSY on build output) - use polling for dependable HMR.
      usePolling: true,
      interval: 1000,
      ignored: ["**/dist/**", "**/dist2/**", "**/android/**"],
    },
  },
});

