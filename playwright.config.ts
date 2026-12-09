import { defineConfig, devices } from "@playwright/test";

// The browser tests run the production build against the test database.
process.loadEnvFile(".env.test");

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  webServer: {
    command:
      "npm run build && npm run cli:build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/ && node .next/standalone/server.js",
    url: "http://localhost:3100/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: { NODE_ENV: "production", PORT: "3100", HOSTNAME: "127.0.0.1" },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
