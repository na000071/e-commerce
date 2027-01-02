/** Where to go after signing in. Only pages of this site, so a crafted link cannot send people elsewhere. */
export function safePath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "http://this-site");
    return url.origin === "http://this-site" ? `${url.pathname}${url.search}` : fallback;
  } catch {
    return fallback;
  }
}
