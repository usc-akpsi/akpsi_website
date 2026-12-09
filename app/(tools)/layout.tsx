import type { Metadata } from "next";
import "../(site)/globals.css";

export const metadata: Metadata = {
  title: "Editor tools | Alpha Kappa Psi USC",
  robots: { index: false, follow: false },
};

// Admin-only pages beside the Keystatic editor; plain chrome, no site nav.
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased font-sans">{children}</body>
    </html>
  );
}
