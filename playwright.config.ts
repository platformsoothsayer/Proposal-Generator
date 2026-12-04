import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.BASE_URL ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "off",
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
    ...(process.env.CHROME_EXECUTABLE_PATH ? { launchOptions: { executablePath: process.env.CHROME_EXECUTABLE_PATH } } : {}),
    // Behind an HTTPS proxy (for example in a CI sandbox), route the test browser through it for remote URLs.
    ...(process.env.BASE_URL && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run start -- -p 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 120_000 },
});
