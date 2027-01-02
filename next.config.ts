import type { NextConfig } from "next";

/** For every reply. The content policy, which differs per request, is in src/proxy.ts. */
const securityHeaders = [
  // Browsers remember to use only https. They ignore this on a local shop.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // For older browsers that do not know the content policy's frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // Only uploaded product pictures may be resized, so nobody can use this for other addresses.
  images: { localPatterns: [{ pathname: "/images/**", search: "" }] },
  // Room for one product photograph of up to 4 MB and the form around it.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
