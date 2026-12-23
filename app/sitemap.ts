import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const PAGES = ["/", "/start", "/method", "/research", "/about", "/data", "/es", "/es/start", "/es/method", "/es/about"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}` }));
}
