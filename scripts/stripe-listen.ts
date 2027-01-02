import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Passes Stripe's test messages on to the shop running on this computer. Stripe cannot reach it
 * directly. Runs Stripe's own tool in Docker, so nothing needs installing.
 */
function main() {
  if (!process.env.STRIPE_SECRET_KEY && existsSync(".env.local")) process.loadEnvFile(".env.local");
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!/^(sk|rk)_test_/.test(key)) {
    throw new Error("Set STRIPE_SECRET_KEY in .env.local to a test key, starting with sk_test_.");
  }
  const tool = spawn(
    "docker",
    [
      ...["run", "--rm", "--init", "-i", "-e", "STRIPE_API_KEY", "stripe/stripe-cli", "listen"],
      ...["--events", "checkout.session.completed,checkout.session.expired,refund.created,refund.updated,refund.failed"],
      ...["--forward-to", "http://host.docker.internal:3000/api/webhooks/stripe"],
    ],
    // Passed through the environment, so the key never shows in the list of running programs.
    { stdio: "inherit", env: { ...process.env, STRIPE_API_KEY: key } },
  );
  tool.on("error", () => console.error("Could not start Docker. Is Docker Desktop running?"));
  tool.on("exit", (code) => (process.exitCode = code ?? 0));
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
