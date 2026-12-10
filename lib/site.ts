import type { Metadata } from "next";

// The site's public address. The bare domain (usc-akpsi.com) redirects here, so
// canonical links, the sitemap and share previews all use this one.
export const SITE_URL = "https://www.usc-akpsi.com";

const SITE_NAME = "Alpha Kappa Psi USC";

/** The picture shown when a link to the site is shared (iMessage, Instagram, Slack…). */
export const SHARE_IMAGE = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "Alpha Kappa Psi USC members in formal wear on a terrace",
};

/**
 * Metadata for one page: its own canonical address and share preview. Next.js
 * replaces the layout's openGraph object rather than merging it, so the shared
 * fields and the share image are repeated here.
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: `/${string}`;
}): Metadata {
  const shareTitle = path === "/" ? title : `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: shareTitle, description, url: path, siteName: SITE_NAME, type: "website", locale: "en_US", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [SHARE_IMAGE] },
  };
}
