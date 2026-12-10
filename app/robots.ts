import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/keystatic", "/keystatic-import", "/keystatic-editors", "/keystatic-bulk", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
