import { databaseTestUrl } from "./database-urls";

// Runs before each test file loads, so src/env.ts sees the test database.
process.env.DATABASE_URL = databaseTestUrl;
