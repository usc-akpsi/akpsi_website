// Turns rows copied from the new-member Google Form's response sheet into
// member entries. Pure functions only (no network, no files) so the preview
// and the import run the exact same mapping.
import slugify from "@sindresorhus/slugify";

/** Fields of a member file, in the key order Keystatic writes. */
export interface ImportedMemberData {
  name: string;
  major?: string;
  pledgeClass: string;
  photo?: string;
  linkedin?: string;
  description?: string;
  isExec: false;
  isAlumni: false;
}

export interface ParsedRow {
  /** 1-based row number in the paste, for messages. */
  row: number;
  name: string;
  slug: string;
  major?: string;
  linkedin?: string;
  description?: string;
  /** Google Drive file id of the headshot, if the row links one. */
  headshotDriveId?: string;
  /** Problems that don't stop the import (missing bio, odd LinkedIn link…). */
  warnings: string[];
}

export interface RejectedRow {
  row: number;
  name: string;
  reason: string;
}

export interface ParseResult {
  rows: ParsedRow[];
  rejected: RejectedRow[];
  /** Form columns the paste had (when it included the header row). */
  headerFound: boolean;
}

type Field = "name" | "major" | "secondMajor" | "minor" | "linkedin" | "description" | "headshot";

// The form's questions, in order. Everything else (emails, phone, timestamp)
// is deliberately never read: the site doesn't show it and the repo shouldn't hold it.
const FORM_ORDER: (Field | null)[] = [
  null, // USC Email
  null, // Personal Email
  "name",
  null, // Phone Number
  "major",
  "secondMajor",
  "minor",
  "linkedin",
  "description",
  "headshot",
];

const HEADER_PATTERNS: [Field, RegExp][] = [
  ["name", /full\s*name/i],
  ["secondMajor", /second\s*major/i],
  ["minor", /minor/i],
  ["major", /^major$/i],
  ["linkedin", /linked\s*in/i],
  ["description", /description|who you are|\bbio\b/i],
  ["headshot", /headshot|photo|picture|image/i],
];

const EMPTY_ANSWERS = new Set(["", "n/a", "na", "none", "no", "-", "--", "nil", "null", "x"]);

/**
 * Splits text copied from Google Sheets into cells. Sheets separates cells
 * with tabs and wraps any cell holding a tab, newline or quote in double
 * quotes (doubling inner quotes), which matters for multi-line bios.
 */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let atCellStart = true;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && atCellStart) {
      inQuotes = true;
      atCellStart = false;
    } else if (ch === "\t") {
      row.push(cell);
      cell = "";
      atCellStart = true;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      atCellStart = true;
    } else {
      cell += ch;
      atCellStart = false;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((c) => c.trim() !== ""));
}

function headerFields(cells: string[]): (Field | null)[] | null {
  const fields = cells.map((cell) => {
    const label = cell.trim();
    return HEADER_PATTERNS.find(([, pattern]) => pattern.test(label))?.[0] ?? null;
  });
  return fields.includes("name") ? fields : null;
}

/** Without a header row, accept the form's own column order, optionally led by Sheets' Timestamp column. */
function positionalFields(cells: string[]): (Field | null)[] {
  const startsWithTimestamp =
    cells.length > FORM_ORDER.length && /^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(cells[0].trim());
  return startsWithTimestamp ? [null, ...FORM_ORDER] : FORM_ORDER;
}

export function answer(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, " ").trim();
  return cleaned && !EMPTY_ANSWERS.has(cleaned.toLowerCase()) ? cleaned : undefined;
}

/** Bios keep their paragraph breaks; other answers are single-line. */
export function paragraphAnswer(value: string | undefined): string | undefined {
  const cleaned = value
    ?.split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
  return cleaned && !EMPTY_ANSWERS.has(cleaned.toLowerCase()) ? cleaned : undefined;
}

export function formatMajor(major?: string, secondMajor?: string, minor?: string): string | undefined {
  const majors = [major, secondMajor].filter((m): m is string => Boolean(m));
  const unique = majors.filter((m, i) => majors.findIndex((o) => o.toLowerCase() === m.toLowerCase()) === i);
  const majorLine = unique.join(" and ");
  if (!minor) return majorLine || undefined;
  return majorLine ? `${majorLine}, Minor in ${minor}` : `Minor in ${minor}`;
}

/** Returns a full https LinkedIn URL, or null when the answer isn't a LinkedIn link. */
export function normalizeLinkedin(value: string): string | null {
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value.replace(/^\/+/, "")}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) return null;
  url.protocol = "https:";
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

/** The first Google Drive file id in a "Headshot Image" answer (forms list uploads as Drive links). */
export function extractDriveFileId(value: string): string | undefined {
  const match = value.match(/[?&]id=([\w-]{20,})/) ?? value.match(/\/d\/([\w-]{20,})/);
  return match?.[1];
}

export function parseFormPaste(text: string): ParseResult {
  const table = parseTsv(text);
  if (table.length === 0) return { rows: [], rejected: [], headerFound: false };

  const header = headerFields(table[0]);
  const dataRows = header ? table.slice(1) : table;
  const rows: ParsedRow[] = [];
  const rejected: RejectedRow[] = [];
  const seenSlugs = new Set<string>();

  dataRows.forEach((cells, index) => {
    const rowNumber = index + 1;
    const fields = header ?? positionalFields(cells);
    const get = (field: Field) => {
      const column = fields.indexOf(field);
      return column === -1 ? undefined : cells[column];
    };

    const name = answer(get("name"));
    if (!name) {
      rejected.push({ row: rowNumber, name: "(no name)", reason: "Full Name is empty" });
      return;
    }
    const slug = slugify(name);
    if (!slug) {
      rejected.push({ row: rowNumber, name, reason: "Name has no letters or numbers to build a file name from" });
      return;
    }
    if (seenSlugs.has(slug)) {
      rejected.push({ row: rowNumber, name, reason: "Appears more than once in this paste" });
      return;
    }
    seenSlugs.add(slug);

    const warnings: string[] = [];
    const major = formatMajor(answer(get("major")), answer(get("secondMajor")), answer(get("minor")));
    if (!major) warnings.push("No major");

    const linkedinAnswer = answer(get("linkedin"));
    const linkedin = linkedinAnswer ? normalizeLinkedin(linkedinAnswer) ?? undefined : undefined;
    if (!linkedinAnswer) warnings.push("No LinkedIn");
    else if (!linkedin) warnings.push(`LinkedIn answer isn't a linkedin.com link, left out: "${linkedinAnswer}"`);

    const description = paragraphAnswer(get("description"));
    if (!description) warnings.push("No bio");

    const headshotAnswer = answer(get("headshot"));
    const headshotDriveId = headshotAnswer ? extractDriveFileId(headshotAnswer) : undefined;
    if (!headshotAnswer) warnings.push("No headshot uploaded");
    else if (!headshotDriveId) warnings.push("Headshot answer isn't a Google Drive link");

    rows.push({ row: rowNumber, name, slug, major, linkedin, description, headshotDriveId, warnings });
  });

  return { rows, rejected, headerFound: header !== null };
}

export function memberFileData(row: ParsedRow, pledgeClass: string, photo?: string): ImportedMemberData {
  // Undefined keys are dropped by JSON.stringify, matching how Keystatic omits empty optional fields.
  return {
    name: row.name,
    major: row.major,
    pledgeClass,
    photo,
    linkedin: row.linkedin,
    description: row.description,
    isExec: false,
    isAlumni: false,
  };
}

export function memberFileContents(data: ImportedMemberData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** Same rule as the editor's pledge class hint: "Fall 2024", "Spring 2027". */
export function normalizePledgeClass(value: string): string | null {
  const match = value.trim().match(/^(spring|fall|summer)\s*(\d{4})$/i);
  if (!match) return null;
  const season = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
  return `${season} ${match[2]}`;
}
