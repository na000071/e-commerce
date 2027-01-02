import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/env";

export type Email = { to: string; subject: string; text: string };

// Emails hold sign-in links, so a deployed site must never write them to disk.
const outbox = process.env.VERCEL ? undefined : env.EMAIL_OUTBOX_DIR;

/** False until a real email service is connected. Pages that depend on email check it. */
export const canSendEmail = Boolean(outbox);

/**
 * The only place that sends email. For now it saves each one as a text file.
 * Connecting a real service, planned as Resend, means changing this file only.
 */
export async function sendEmail({ to, subject, text }: Email): Promise<void> {
  if (!outbox) throw new Error("No email service is connected.");
  await mkdir(outbox, { recursive: true });
  const name = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.txt`;
  await writeFile(path.join(/* turbopackIgnore: true */ outbox, name), `To: ${to}\nSubject: ${subject}\n\n${text}\n`);
}
