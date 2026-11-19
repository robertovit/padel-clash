import { defineConfig } from "@playwright/test";

/**
 * Browser smoke tests (`npm run e2e`). Builds the app and runs it with `vite preview`.
 * First run on a new machine: `npx playwright install chromium`.
 */
const PORT = 4174;

export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", viewport: { width: 1440, height: 900 } },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
