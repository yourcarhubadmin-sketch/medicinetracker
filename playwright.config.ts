import { defineConfig } from "@playwright/test";

/**
 * E2E tests (Phase 5) run against the Vite dev server with a fresh seeded
 * database per test (each test clears IndexedDB before the app loads).
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:5173",
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "npm run dev",
    port: 5173,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
