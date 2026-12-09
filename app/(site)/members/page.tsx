import type { Metadata } from "next";
import MembersHero from "@/components/members/MembersHero";
import ExecutiveBoardFull from "@/components/members/ExecutiveBoardFull";
import ActiveMembers from "@/components/members/ActiveMembers";
import { getExecBoard, getMembers } from "@/lib/content";

export const metadata: Metadata = {
  title: "Members",
  description:
    "Meet the talented brothers of Alpha Kappa Psi - from our executive board to our active members.",
};

export default function MembersPage() {
  const members = getMembers();

  return (
    <>
      <MembersHero />
      <ExecutiveBoardFull execMembers={getExecBoard()} />
      {/* Alumni aren't featured for now (getMembers leaves them out); components/members/AlumniSpotlight.tsx is kept for when they are. */}
      <ActiveMembers members={members} />
    </>
  );
}
