import Hero from "@/components/home/Hero";
import About from "@/components/home/About";
import WhatYouWillGet from "@/components/home/WhatYouWillGet";
import CompanyCarousel from "@/components/home/CompanyCarousel";
import ExecutiveBoard from "@/components/home/ExecutiveBoard";
import BentoPhotoGrid from "@/components/home/BentoPhotoGrid";
import {
  getCompanies,
  getExecBoard,
  getGallery,
  getHomeContent,
  getRecruitment,
  getSiteSettings,
} from "@/lib/content";

export default function Home() {
  const settings = getSiteSettings();
  const { semester, applicationFormUrl } = getRecruitment();

  return (
    <>
      <Hero
        tagline={settings.heroTagline}
        subtitle={settings.heroSubtitle}
        semester={semester}
        applicationFormUrl={applicationFormUrl}
      />
      <About
        heading={settings.aboutHeading}
        paragraphs={settings.aboutParagraphs}
        stats={settings.stats}
      />
      <WhatYouWillGet cards={getHomeContent().whatYouGet} />
      <CompanyCarousel companies={getCompanies()} />
      <BentoPhotoGrid photos={getGallery()} />
      <ExecutiveBoard execMembers={getExecBoard()} />
    </>
  );
}
