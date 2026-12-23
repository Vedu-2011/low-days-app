import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Public pages can be found. Plans, share links and the API are private: crawlers stay out. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/plan", "/day", "/share", "/p/", "/api/", "/es/plan", "/es/day", "/es/share", "/es/p/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
