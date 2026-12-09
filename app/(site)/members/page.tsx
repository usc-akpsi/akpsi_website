import type { Metadata } from "next";
import MembersHero from "@/components/members/MembersHero";
import ExecutiveBoardFull from "@/components/members/ExecutiveBoardFull";
import ActiveMembers from "@/components/members/ActiveMembers";
import AlumniSpotlight from "@/components/members/AlumniSpotlight";
import { getExecBoard, getMembers } from "@/lib/content";

export const metadata: Metadata = {
  title: "Members",
  description:
    "Meet the talented brothers of Alpha Kappa Psi - from our executive board to active members and distinguished alumni.",
};

export default function MembersPage() {
  const members = getMembers();

  return (
    <>
      <MembersHero />
      <ExecutiveBoardFull execMembers={getExecBoard()} />
      <ActiveMembers members={members} />
      <AlumniSpotlight members={members} />
    </>
  );
}
