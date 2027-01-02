import { defineConfig, devices } from "@playwright/test";
import { browserTestUrl } from "./tests/support/database-urls";
import { fakeStripeKey, fakeWebhookSecret } from "./tests/support/fake-stripe";
import { browserTestOutbox } from "./tests/support/outbox";

const port = 3100;
const stripePort = 3101;
// Windows already ships Edge, so local runs need no browser download. CI uses Chromium.
const channel = process.env.CI ? undefined : "msedge";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  globalSetup: "./tests/support/warm-up.ts",
  fullyParallel: true,
  // More browsers than this at once slowed a typical laptop until tests timed out.
  workers: 2,
  // Whole shopping journeys are long. Each single check still has to pass within 5 seconds.
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", testIgnore: "admin.spec.ts", use: { ...devices["Desktop Chrome"], channel } },
    { name: "mobile", testIgnore: "admin.spec.ts", use: { ...devices["Pixel 7"], channel } },
    // Last, because it changes the products the other tests count.
    {
      name: "admin",
      testMatch: "admin.spec.ts",
      dependencies: ["desktop", "mobile"],
      // Signing in takes about a second, and up to six when the computer is busy.
      expect: { timeout: 15_000 },
      use: { ...devices["Desktop Chrome"], channel },
    },
  ],
  webServer: [
    {
      // Payments go to a stand-in on this computer, so tests need no Stripe account.
      command: `npx tsx tests/support/run-fake-stripe.ts ${stripePort} http://localhost:${port}/api/webhooks/stripe`,
      port: stripePort,
      reuseExistingServer: false,
    },
    {
      // Tests the production build: run `npm run build` first.
      command: `npx tsx tests/support/prepare-browser-tests.ts && npm run start -- --port ${port}`,
      env: {
        DATABASE_URL: browserTestUrl,
        AUTH_SECRET: "only-for-tests-never-used-on-a-real-site",
        SITE_URL: `http://localhost:${port}`,
        EMAIL_OUTBOX_DIR: browserTestOutbox,
        SHOP_ALERT_EMAIL: "shop@example.com",
        STRIPE_SECRET_KEY: fakeStripeKey,
        STRIPE_WEBHOOK_SECRET: fakeWebhookSecret,
        STRIPE_TEST_SERVER: `http://127.0.0.1:${stripePort}`,
      },
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
      // Preparing the database and starting can be slow on a busy computer.
      timeout: 120_000,
    },
  ],
});
