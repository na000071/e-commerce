import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cartLifetimeDays } from "./cart";

const cookieName = "kanz_cart";

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Identifies the visitor's cart, or null when they have none. Only the hash is ever stored. */
export async function readCartKey(): Promise<string | null> {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[\w-]{43}$/.test(token) ? hash(token) : null;
}

/** Same, but starts a cart cookie when needed and renews it. Only works inside a Server Action. */
export async function ensureCartKey(): Promise<string> {
  const store = await cookies();
  const existing = store.get(cookieName)?.value;
  const token = existing && /^[\w-]{43}$/.test(existing) ? existing : randomBytes(32).toString("base64url");
  store.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: cartLifetimeDays * 24 * 60 * 60,
  });
  return hash(token);
}
