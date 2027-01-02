import "server-only";
import { createStackParser, createTransport } from "@sentry/core";
import { nodeStackLineParser, ServerRuntimeClient } from "@sentry/core/server";
import { after } from "next/server";
import { env } from "@/env";

const client = env.SENTRY_DSN
  ? new ServerRuntimeClient({
      dsn: env.SENTRY_DSN,
      environment: process.env.VERCEL_ENV ?? "local",
      release: process.env.VERCEL_GIT_COMMIT_SHA,
      // Nothing is collected by itself: only what sendErrorReport() puts in a report is sent.
      integrations: [],
      stackParser: createStackParser(nodeStackLineParser()),
      transport: (options) =>
        createTransport(options, async ({ body }) => {
          const reply = await fetch(options.url, {
            method: "POST",
            body: body as BodyInit,
            headers: options.headers,
            signal: AbortSignal.timeout(5000),
          });
          return {
            statusCode: reply.status,
            headers: {
              "x-sentry-rate-limits": reply.headers.get("x-sentry-rate-limits"),
              "retry-after": reply.headers.get("retry-after"),
            },
          };
        }),
    })
  : undefined;
client?.init();

/** An outage can fail every request, so the same problem is sent at most once a minute. */
const quietMilliseconds = 60_000;
const lastSent = new Map<string, number>();

/**
 * Alerts the shop's owner through Sentry. The error's own message is left out, because it can repeat
 * what a customer typed. The full error is in the host's logs at the same time.
 */
export async function sendErrorReport(description: string, error: unknown, route?: string): Promise<void> {
  if (!client) return;
  const code = error instanceof Error && "code" in error ? ` ${String(error.code)}` : "";
  const type = error instanceof Error ? `${error.name}${code}` : "Problem";
  const problem = `${description}|${type}|${route}`;
  const now = Date.now();
  if (now - (lastSent.get(problem) ?? 0) < quietMilliseconds) return;
  if (lastSent.size > 200) lastSent.clear();
  lastSent.set(problem, now);

  // Only the "at file:line" part: the lines above it hold the message.
  const stack = (error instanceof Error && error.stack ? error.stack : "")
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .join("\n");
  const frames = client.getOptions().stackParser(stack);
  client.captureEvent({
    level: "error",
    transaction: route,
    exception: { values: [{ type, value: description, ...(frames.length && { stacktrace: { frames } }) }] },
  });
  await client.flush(6000);
}

/** For problems the shop recovers from, which nobody would otherwise notice. */
export function reportError(description: string, error?: unknown): void {
  if (error === undefined) console.error(description);
  else console.error(description, error);
  if (!client) return;
  const send = () => sendErrorReport(description, error).catch(() => {});
  try {
    // Keeps the server running until the report is sent, without making the visitor wait.
    after(send);
  } catch {
    // Outside a request.
    void send();
  }
}
