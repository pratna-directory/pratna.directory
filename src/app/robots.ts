import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Lets search engines read everything but the mark's design page, and points them to the sitemap.
 * The admin pages aren't listed, since anyone can read this file. They ask not to be indexed instead.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/glyph"] },
    ...(SITE_URL && { sitemap: `${SITE_URL}/sitemap.xml` }),
  };
}
