import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Set E2E_URL to test a server that is already running, such as `npm run dev`.
const runningUrl = process.env.E2E_URL;
// Windows always has Edge, so no browser download is needed there.
const channel = process.platform === "win32" ? "msedge" : undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  use: { baseURL: runningUrl ?? `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 }, channel } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, channel } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, channel } },
  ],
  webServer: runningUrl ? undefined : {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/manifest.webmanifest`,
    reuseExistingServer: false,
  },
});
