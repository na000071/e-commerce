import type { MetadataRoute } from "next";
import { isOpenToSearch } from "@/content/site";
import { env } from "@/env";

export const dynamic = "force-dynamic";

/**
 * Before launch every page asks not to be listed. Search engines must still be able to read
 * that request, so pages are not blocked here.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/api/" },
    ...(isOpenToSearch && { sitemap: new URL("/sitemap.xml", env.SITE_URL).href }),
  };
}
