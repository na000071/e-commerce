const base = process.env.TEST_DATABASE_SERVER ?? "postgresql://kanz:local_dev_only@localhost:5433";

/** Separate from the development database, because tests erase everything in them. */
export const databaseTestUrl = `${base}/moroccan_kanz_test`;
export const browserTestUrl = `${base}/moroccan_kanz_e2e`;
