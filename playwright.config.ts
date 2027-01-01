import { defineConfig, devices } from "@playwright/test";
import { browserTestUrl } from "./tests/support/database-urls";
import { browserTestOutbox } from "./tests/support/outbox";

const port = 3100;
// Windows already ships Edge, so local runs need no browser download. CI uses Chromium.
const channel = process.env.CI ? undefined : "msedge";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  globalSetup: "./tests/support/warm-up.ts",
  fullyParallel: true,
  // More browsers than this at once slowed a typical laptop until tests timed out.
  workers: 3,
  // Whole shopping journeys are long. Each single check still has to pass within 5 seconds.
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel } },
  ],
  // Tests the production build: run `npm run build` first.
  webServer: {
    command: `npx tsx tests/support/prepare-browser-tests.ts && npm run start -- --port ${port}`,
    env: {
      DATABASE_URL: browserTestUrl,
      AUTH_SECRET: "only-for-tests-never-used-on-a-real-site",
      SITE_URL: `http://localhost:${port}`,
      EMAIL_OUTBOX_DIR: browserTestOutbox,
    },
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    // Preparing the database and starting can be slow on a busy computer.
    timeout: 120_000,
  },
});
