import type { Metadata } from "next";
import RecruitmentHero from "@/components/recruitment/RecruitmentHero";
import RushTimeline from "@/components/recruitment/RushTimeline";
import FAQ from "@/components/recruitment/FAQ";
import WhyAZ from "@/components/recruitment/WhyAZ";
import MissionValues from "@/components/recruitment/MissionValues";
import Eligibility from "@/components/recruitment/Eligibility";
import { getRecruitment } from "@/lib/content";

export function generateMetadata(): Metadata {
  const { semester } = getRecruitment();
  return {
    title: "Recruitment",
    description: `Join Alpha Kappa Psi - USC's premier professional business fraternity. Learn about our ${semester} Rush and apply today.`,
  };
}

export default function RecruitmentPage() {
  const recruitment = getRecruitment();

  return (
    <>
      <RecruitmentHero
        applicationFormUrl={recruitment.applicationFormUrl}
        applicationDeadline={recruitment.applicationDeadline}
      />
      <RushTimeline
        semester={recruitment.semester}
        events={recruitment.events}
      />
      <WhyAZ cards={recruitment.whyJoin} />
      <MissionValues values={recruitment.values} />
      <Eligibility
        requirements={recruitment.eligibility}
        note={recruitment.eligibilityNote}
      />
      <FAQ items={recruitment.faq} />
    </>
  );
}
