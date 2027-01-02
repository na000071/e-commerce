import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
