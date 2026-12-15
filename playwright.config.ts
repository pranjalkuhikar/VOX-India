import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: { headless: true, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    { command: "npm --workspace @vox/customer run dev -- --host 127.0.0.1", url: "http://127.0.0.1:5173/customer/", reuseExistingServer: !process.env.CI, timeout: 120000 },
    { command: "npm --workspace @vox/workspace run dev -- --host 127.0.0.1", url: "http://127.0.0.1:5174/workspace/", reuseExistingServer: !process.env.CI, timeout: 120000 },
    { command: "npm --workspace @vox/admin run dev -- --host 127.0.0.1", url: "http://127.0.0.1:5175/admin/", reuseExistingServer: !process.env.CI, timeout: 120000 },
  ],
});
