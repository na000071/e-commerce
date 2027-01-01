import { rm } from "node:fs/promises";
import { seedSampleCatalog } from "../../prisma/sample-catalog";
import { seedSampleOffers } from "../../prisma/sample-offers";
import { connect, eraseEverything, migrate } from "./database";
import { browserTestUrl } from "./database-urls";
import { browserTestOutbox } from "./outbox";

/** Gives every browser test run the same fresh sample catalogue. */
async function main() {
  await rm(browserTestOutbox, { recursive: true, force: true });
  migrate(browserTestUrl);
  const db = connect(browserTestUrl);
  try {
    await eraseEverything(db);
    await seedSampleCatalog(db);
    await seedSampleOffers(db);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
