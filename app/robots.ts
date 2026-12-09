import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/keystatic", "/keystatic-import", "/keystatic-editors", "/keystatic-bulk", "/api/"],
    },
    sitemap: "https://usc-akpsi.com/sitemap.xml",
  };
}
