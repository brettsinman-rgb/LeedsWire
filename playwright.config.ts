import { defineConfig, devices } from "@playwright/test";

if (process.env.LEEDSWIRE_ISOLATED_TEST !== "1") {
  throw new Error("Run npm run test:e2e to use the isolated, offline test copy.");
}

const port = 3200;

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: process.env.LEEDSWIRE_ADMIN_AUTH_MODE === "supabase" ? [] : ["**/admin-identity.spec.ts"],
  timeout: 45_000,
  expect: {
    timeout: 8_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    serviceWorkers: "block",
    baseURL: `http://localhost:${port}`,
    browserName: "chromium",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 -p 3200",
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1920, height: 1080 },
      },
    },
    {
      name: "tablet",
      use: {
        ...devices["iPad Pro 11"],
        browserName: "chromium",
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["iPhone 13"],
        browserName: "chromium",
      },
    },
  ],
});
