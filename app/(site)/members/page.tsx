import type { Metadata } from "next";
import MembersHero from "@/components/members/MembersHero";
import ExecutiveBoardFull from "@/components/members/ExecutiveBoardFull";
import ActiveMembers from "@/components/members/ActiveMembers";
import { getExecBoard, getMembers } from "@/lib/content";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Members",
  description:
    "Meet the talented brothers of Alpha Kappa Psi - from our executive board to our active members.",
  path: "/members",
});

export default function MembersPage() {
  const members = getMembers();

  return (
    <>
      <MembersHero />
      <ExecutiveBoardFull execMembers={getExecBoard()} />
      <ActiveMembers members={members} />
    </>
  );
}
