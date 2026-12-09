// Turns rows copied from the AZ head form (name + short description) into AZ
// mentor entries, matching each name to someone in the member directory so the
// LinkedIn and headshot come from there. Pure functions only.
import slugify from "@sindresorhus/slugify";
import { answer, paragraphAnswer, parseTsv, type RejectedRow } from "./members";

/** What the importer needs from a member file. */
export interface DirectoryMember {
  slug: string;
  name: string;
  pledgeClass?: string;
  photo?: string;
  linkedin?: string;
}

/** Fields of a mentor file, in the key order Keystatic writes. */
export interface ImportedMentorData {
  name: string;
  group: string;
  photo?: string;
  linkedin?: string;
  description: string;
  order: number;
}

export interface ParsedMentorRow {
  row: number;
  name: string;
  description: string;
  /** Raw answer from an optional "AZ group" column, resolved against the groups later. */
  groupAnswer?: string;
}

export interface MentorParseResult {
  rows: ParsedMentorRow[];
  rejected: RejectedRow[];
  headerFound: boolean;
}

type Field = "name" | "description" | "group";

const HEADER_PATTERNS: [Field, RegExp][] = [
  ["name", /name/i],
  ["description", /description|who you are|\bbio\b|about/i],
  ["group", /group|track|\baz\b/i],
];

function headerFields(cells: string[]): (Field | null)[] | null {
  const fields = cells.map((cell) => HEADER_PATTERNS.find(([, p]) => p.test(cell.trim()))?.[0] ?? null);
  return fields.includes("name") && fields.includes("description") ? fields : null;
}

/** Without a header: name, description[, group], optionally led by Sheets' Timestamp. */
function positionalFields(cells: string[]): (Field | null)[] {
  const order: Field[] = ["name", "description", "group"];
  return /^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(cells[0]?.trim() ?? "") ? [null, ...order] : order;
}

export function parseMentorPaste(text: string): MentorParseResult {
  const table = parseTsv(text);
  if (table.length === 0) return { rows: [], rejected: [], headerFound: false };

  const header = headerFields(table[0]);
  const rows: ParsedMentorRow[] = [];
  const rejected: RejectedRow[] = [];
  const seen = new Set<string>();

  (header ? table.slice(1) : table).forEach((cells, index) => {
    const row = index + 1;
    const fields = header ?? positionalFields(cells);
    const get = (field: Field) => {
      const column = fields.indexOf(field);
      return column === -1 ? undefined : cells[column];
    };

    const name = answer(get("name"));
    if (!name) return void rejected.push({ row, name: "(no name)", reason: "Name is empty" });
    const key = normalizeName(name);
    if (seen.has(key)) return void rejected.push({ row, name, reason: "Appears more than once in this paste" });
    seen.add(key);
    const description = paragraphAnswer(get("description"));
    if (!description) return void rejected.push({ row, name, reason: "Description is empty (the site needs one)" });

    rows.push({ row, name, description, groupAnswer: answer(get("group")) });
  });

  return { rows, rejected, headerFound: header !== null };
}

// ---------------------------------------------------------------- name matching

/** "José  O'Neil-Park" → "jose oneil park" */
export function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type MatchStrength = "exact" | "strong" | "weak";

export interface NameMatch {
  member: DirectoryMember;
  strength: MatchStrength;
}

function matchStrength(pasted: string[], member: string[]): MatchStrength | null {
  if (pasted.join(" ") === member.join(" ")) return "exact";
  const [pFirst, pLast] = [pasted[0], pasted.at(-1)];
  const [mFirst, mLast] = [member[0], member.at(-1)];
  // Middle names/initials on either side: "Hannah Lee" ↔ "Hannah Y Lee".
  if (pasted.length > 1 && member.length > 1 && pFirst === mFirst && pLast === mLast) return "strong";
  // Every pasted word appears in the directory name, or the other way round.
  const contains = (a: string[], b: string[]) => a.length > 1 && a.every((w) => b.includes(w));
  if (contains(pasted, member) || contains(member, pasted)) return "strong";
  // Same last name and a first name that starts the same way ("Chris" ↔ "Christopher").
  if (pLast === mLast && (pFirst.startsWith(mFirst) || mFirst.startsWith(pFirst))) return "strong";
  // Shares the first or last name only: worth offering, never chosen automatically.
  if (pasted.length > 1 && member.length > 1 && (pFirst === mFirst || pLast === mLast)) return "weak";
  return null;
}

const STRENGTH_RANK: Record<MatchStrength, number> = { exact: 0, strong: 1, weak: 2 };

/** Directory members that could be this person, best first. */
export function findMatches(name: string, directory: DirectoryMember[]): NameMatch[] {
  const pasted = normalizeName(name).split(" ").filter(Boolean);
  if (pasted.length === 0) return [];
  const matches: NameMatch[] = [];
  for (const member of directory) {
    const strength = matchStrength(pasted, normalizeName(member.name).split(" ").filter(Boolean));
    if (strength) matches.push({ member, strength });
  }
  return matches.sort(
    (a, b) => STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] || a.member.name.localeCompare(b.member.name),
  );
}

/** The member to use without asking: the single exact match, else the single strong one. */
export function automaticMatch(matches: NameMatch[]): DirectoryMember | undefined {
  for (const level of ["exact", "strong"] as const) {
    const atLevel = matches.filter((m) => m.strength === level);
    if (atLevel.length === 1) return atLevel[0].member;
    if (atLevel.length > 1) return undefined;
  }
  return undefined;
}

// ---------------------------------------------------------------- groups

export interface GroupOption {
  id: string;
  label: string;
}

/** Matches a typed group answer ("AZC", "Consulting", "az13") to a group id. */
export function resolveGroup(value: string | undefined, groups: (GroupOption & { aliases: string[] })[]) {
  if (!value) return undefined;
  const wanted = normalizeName(value).replace(/\s/g, "");
  return groups.find((g) => [g.id, ...g.aliases].some((a) => normalizeName(a).replace(/\s/g, "") === wanted))?.id;
}

// ---------------------------------------------------------------- files

export function mentorSlug(member: DirectoryMember): string {
  return slugify(member.name);
}

/** The member photo's original under assets/, from its public path ("/images/members/x/photo.png"). */
export function memberPhotoAsset(member: DirectoryMember): string | undefined {
  const match = member.photo?.match(/^\/images\/members\/([^/]+\/photo\.[a-z]+)$/i);
  return match ? `assets/members/${match[1]}` : undefined;
}

export function mentorFileContents(data: ImportedMentorData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}
