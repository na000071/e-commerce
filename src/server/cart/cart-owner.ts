import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/server/auth/session";
import { cartLifetimeDays, moveGuestCart, type CartOwner } from "./cart";
import { reportError } from "@/server/report-error";

const cookieName = "kanz_cart";

async function readToken(): Promise<string | null> {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[\w-]{43}$/.test(token) ? token : null;
}

/** Only the hash is ever stored. */
function toOwner(token: string) {
  return { tokenHash: createHash("sha256").update(token).digest("hex") };
}

/** Whose cart this visitor sees, or null when they are a guest without one. */
export async function readCartOwner(): Promise<CartOwner | null> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id };
  const token = await readToken();
  return token ? toOwner(token) : null;
}

/** Same, but starts a guest's cookie when needed and renews it. Only works inside a Server Action. */
export async function ensureCartOwner(): Promise<CartOwner> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id };
  const token = (await readToken()) ?? randomBytes(32).toString("base64url");
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: cartLifetimeDays * 24 * 60 * 60,
  });
  return toOwner(token);
}

/** Moves this visitor's guest cart into the account they just signed in to. */
export async function claimGuestCart(userId: string): Promise<void> {
  const token = await readToken();
  if (!token) return;
  try {
    await moveGuestCart(toOwner(token).tokenHash, userId);
    (await cookies()).delete(cookieName);
  } catch (error) {
    // Signing in still works. The cookie stays, so the next sign-in tries again.
    reportError("Could not move a guest cart", error);
  }
}
