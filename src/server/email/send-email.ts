import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { site } from "@/content/site";
import { env } from "@/env";

export type Email = { to: string; subject: string; text: string };

// Emails hold sign-in links, so a deployed site must never write them to disk.
const outbox = process.env.VERCEL ? undefined : env.EMAIL_OUTBOX_DIR;
const resend = env.RESEND_API_KEY && env.EMAIL_FROM ? { key: env.RESEND_API_KEY, from: env.EMAIL_FROM } : undefined;

/** False until emails can be saved or sent. Pages that depend on email check it. */
export const canSendEmail = Boolean(outbox || resend);

/** The only place that sends email. Development and tests save each one as a text file instead. */
export async function sendEmail(email: Email): Promise<void> {
  if (outbox) return saveEmail(outbox, email);
  if (!resend) throw new Error("No email service is connected.");
  await sendWithResend(resend, email);
}

async function saveEmail(folder: string, { to, subject, text }: Email) {
  await mkdir(folder, { recursive: true });
  const name = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.txt`;
  await writeFile(path.join(/* turbopackIgnore: true */ folder, name), `To: ${to}\nSubject: ${subject}\n\n${text}\n`);
}

/** Pauses before the second and third attempts. */
const retryDelays = [500, 2000];

async function sendWithResend({ key, from }: { key: string; from: string }, { to, subject, text }: Email) {
  const request = {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // The same for every attempt, so a retry never sends a second copy.
      "Idempotency-Key": randomUUID(),
      // Resend refuses requests without one.
      "User-Agent": "online-shop/1.0",
    },
    body: JSON.stringify({ from: `${site.name} <${from}>`, to, subject, text }),
  };
  for (let attempt = 0; ; attempt++) {
    const problem = await fetch("https://api.resend.com/emails", { ...request, signal: AbortSignal.timeout(8000) }).then(
      async (reply) => (reply.ok ? null : { status: reply.status, reason: await readReason(reply) }),
      () => ({ status: 0, reason: "no reply" }),
    );
    if (!problem) return;
    const mayPass = [0, 409, 429].includes(problem.status) || problem.status >= 500;
    const delay = retryDelays[attempt];
    if (!mayPass || delay === undefined) throw new Error(`Resend refused an email: ${problem.status} ${problem.reason}`);
    await wait(delay);
  }
}

/** Resend's short name for the problem. Its full message can repeat the customer's address. */
async function readReason(reply: Response): Promise<string> {
  const body: unknown = await reply.json().catch(() => null);
  return body && typeof body === "object" && "name" in body ? String(body.name) : "unknown";
}
