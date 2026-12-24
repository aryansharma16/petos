import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./tests/e2e/config";

// Windows always has Edge, so no browser download is needed there.
const channel = process.platform === "win32" ? "msedge" : undefined;
const chrome = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 }, channel } },
    { name: "tablet", use: { ...chrome, viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, channel } },
    { name: "desktop", use: { ...chrome, viewport: { width: 1440, height: 900 }, channel } },
  ],
  webServer: {
    command: "npx tsx --conditions=react-server tests/e2e/server.ts",
    url: `${BASE_URL}/login`,
    reuseExistingServer: false,
    stdout: "ignore",
  },
});
