import type { Metadata } from "next";
import AccountMenuLink from "./AccountMenuLink";
import ImportShortcut from "./ImportShortcut";
import KeystaticApp from "./keystatic";

export const metadata: Metadata = {
  title: "Content editor | Alpha Kappa Psi USC",
  robots: { index: false, follow: false },
};

export default function KeystaticLayout() {
  return (
    <html lang="en">
      <body>
        <KeystaticApp />
        <ImportShortcut />
        <AccountMenuLink />
      </body>
    </html>
  );
}
