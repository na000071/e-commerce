import { NextResponse, type NextRequest } from "next/server";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Tells browsers what a page may load and run. Scripts need this request's own secret (the nonce),
 * which Next.js adds to its scripts by itself, so a script someone manages to inject never runs.
 * To add another company's script later, add its address to script-src.
 */
function contentPolicy(nonce: string): string {
  const rules = {
    "default-src": "'self'",
    "script-src": `'self' 'nonce-${nonce}'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src": `'self' ${isDevelopment ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // Style attributes place pictures and chart bars. They cannot run anything.
    "style-src-attr": "'unsafe-inline'",
    "img-src": "'self' blob: data:",
    "object-src": "'none'",
    "base-uri": "'none'",
    // Without JavaScript, the payment form is sent on to Stripe's page.
    "form-action": "'self' https://checkout.stripe.com",
    "frame-ancestors": "'none'",
    // Not on a local shop, which has no https.
    ...(process.env.SITE_URL?.startsWith("https:") && { "upgrade-insecure-requests": "" }),
  };
  return Object.entries(rules)
    .map(([name, value]) => `${name} ${value}`.trim())
    .join("; ");
}

export function proxy(request: NextRequest): NextResponse {
  const policy = contentPolicy(crypto.randomUUID());
  const headers = new Headers(request.headers);
  // Next.js reads the nonce from here while it builds the page.
  headers.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

/** Every page, but not files and messages between servers. */
export const config = { matcher: "/((?!api/|images/|_next/static|_next/image).*)" };
