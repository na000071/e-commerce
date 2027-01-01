import { databaseTestUrl } from "./database-urls";
import { databaseTestOutbox } from "./outbox";

// Runs before each test file loads, so src/env.ts sees the test database.
process.env.DATABASE_URL = databaseTestUrl;
process.env.AUTH_SECRET = "only-for-tests-never-used-on-a-real-site";
process.env.SITE_URL = "http://localhost:3000";
process.env.EMAIL_OUTBOX_DIR = databaseTestOutbox;
