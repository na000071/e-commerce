import { seedSampleCatalog } from "../../prisma/sample-catalog";
import { seedSampleOffers } from "../../prisma/sample-offers";
import { connect, eraseEverything, migrate } from "./database";
import { browserTestUrl } from "./database-urls";

/** Gives every browser test run the same fresh sample catalogue. */
async function main() {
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
