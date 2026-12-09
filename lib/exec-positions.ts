/**
 * Exec board positions, in the order the board is shown. The editor's "Exec role"
 * dropdown offers exactly these; when two people hold one, the site shows
 * "Co-<position>" for both.
 */
export const EXEC_POSITIONS = [
  "President",
  "Vice President of Administration",
  "Vice President of Social Affairs / Social Chairs",
  "Vice President of Professional Development",
  "Vice President of Public Relations / Rush Chairs",
  "Secretary",
  "Master of Rituals",
  "Vice President of Membership",
  "Vice President of External Affairs",
  "Vice President of Finances / Treasurer",
] as const;

/** Position in EXEC_POSITIONS, or past the end for a role not in the list. */
export function execPositionRank(role: string | undefined): number {
  const index = role ? EXEC_POSITIONS.indexOf(role as (typeof EXEC_POSITIONS)[number]) : -1;
  return index === -1 ? EXEC_POSITIONS.length : index;
}

/** "President" → "Co-President" when more than one person holds it. */
export function execTitle(role: string, holders: number): string {
  return holders > 1 ? `Co-${role}` : role;
}
