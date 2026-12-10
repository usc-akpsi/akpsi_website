import type { Metadata } from "next";
import CareersHero from "@/components/careers/CareersHero";
import AzGroupSection from "@/components/careers/AzGroupSection";
import WhatYouGet from "@/components/careers/WhatYouGet";
import WhereOurMembersWork from "@/components/careers/WhereOurMembersWork";
import Testimonials from "@/components/careers/Testimonials";
import { getAzGroups, getCareersContent, getCompanies } from "@/lib/content";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Careers",
  description:
    "Discover career development opportunities at Alpha Kappa Psi through AZ Groups, mentorship, and alumni connections.",
  path: "/careers",
});

export default function CareersPage() {
  const groups = getAzGroups();
  const careers = getCareersContent();

  return (
    <>
      <CareersHero />
      <WhatYouGet
        intro={careers.azGroupsIntro}
        tracks={groups.map((group) => ({ id: group.id, track: group.track }))}
      />
      {groups.map((group) => (
        <AzGroupSection key={group.id} group={group} />
      ))}
      <WhereOurMembersWork companies={getCompanies()} />
      <Testimonials testimonials={careers.testimonials} />
    </>
  );
}
