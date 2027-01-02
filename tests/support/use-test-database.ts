import { databaseTestUrl } from "./database-urls";
import { fakeStripeKey, fakeWebhookSecret } from "./fake-stripe";
import { databaseTestOutbox } from "./outbox";

// Runs before each test file loads, so src/env.ts sees the test database.
process.env.DATABASE_URL = databaseTestUrl;
process.env.AUTH_SECRET = "only-for-tests-never-used-on-a-real-site";
process.env.SITE_URL = "http://localhost:3000";
process.env.EMAIL_OUTBOX_DIR = databaseTestOutbox;
process.env.SHOP_ALERT_EMAIL = "shop@example.com";
// A stand-in for Stripe, which each test file that needs it starts on this port.
process.env.STRIPE_SECRET_KEY = fakeStripeKey;
process.env.STRIPE_WEBHOOK_SECRET = fakeWebhookSecret;
process.env.STRIPE_TEST_SERVER = "http://127.0.0.1:3102";
process.env.CRON_SECRET = "only-for-tests-never-used-on-a-real-site";
