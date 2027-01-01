import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export const browserTestOutbox = ".emails/browser-tests";
export const databaseTestOutbox = ".emails/database-tests";

/** Every email saved for one address, oldest first. */
export async function readEmails(folder: string, to: string): Promise<string[]> {
  const names = await readdir(folder).catch(() => []);
  const emails = await Promise.all(names.sort().map((name) => readFile(path.join(folder, name), "utf8")));
  return emails.filter((email) => email.startsWith(`To: ${to}\n`));
}

export function findToken(email: string | undefined): string {
  const token = email?.match(/[?&]token=([^\s&]+)/)?.[1];
  if (!token) throw new Error("The email has no link with a token.");
  return decodeURIComponent(token);
}
