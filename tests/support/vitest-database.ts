import { migrate } from "./database";
import { databaseTestUrl } from "./database-urls";

/** Runs once before the database tests. */
export default function setup() {
  migrate(databaseTestUrl);
}
