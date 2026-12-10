// Build-time loaders for everything under content/. These files are edited
// through the CMS, so each loader validates the fields the site depends on and
// fails the build with the offending file's path rather than rendering a
// half-broken page.
import fs from "node:fs";
import path from "node:path";
import { execPositionRank, execTitle } from "@/lib/exec-positions";
import { isIconName, type IconName } from "@/lib/icons";
import { pacificTimeToIso } from "@/lib/time";
import type {
  AzGroup,
  Company,
  Event,
  FAQ,
  Member,
  Mentor,
  Photo,
  Testimonial,
} from "@/types";

const CONTENT_DIR = path.join(process.cwd(), "content");

type Json = Record<string, unknown>;

class ContentError extends Error {
  constructor(file: string, problem: string) {
    super(`content/${file}: ${problem}`);
    this.name = "ContentError";
  }
}

function readJson(file: string): Json {
  const fullPath = path.join(CONTENT_DIR, file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  } catch (error) {
    throw new ContentError(
      file,
      `could not be read as JSON (${(error as Error).message})`,
    );
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ContentError(file, "expected a JSON object");
  }
  return parsed as Json;
}

/** Every entry of a collection folder, keyed by its file name (the slug). */
function readCollection(
  dir: string,
): { slug: string; file: string; data: Json }[] {
  return fs
    .readdirSync(path.join(CONTENT_DIR, dir))
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const file = `${dir}/${name}`;
      return { slug: name.replace(/\.json$/, ""), file, data: readJson(file) };
    });
}

function requireString(data: Json, key: string, file: string): string {
  const value = data[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new ContentError(file, `"${key}" is required`);
  }
  return value;
}

function optionalString(data: Json, key: string): string | undefined {
  const value = data[key];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function optionalNumber(data: Json, key: string): number | undefined {
  const value = data[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

/**
 * A link typed into the editor, made absolute. "www.linkedin.com/in/x" without
 * a scheme would otherwise be read as a path on this site and 404.
 */
function optionalUrl(data: Json, key: string): string | undefined {
  const value = optionalString(data, key)?.trim();
  if (!value) return undefined;
  return /^https?:\/\//i.test(value) ? value : `https://${value.replace(/^\/+/, "")}`;
}

function requireList(data: Json, key: string, file: string): Json[] {
  const value = data[key];
  if (!Array.isArray(value))
    throw new ContentError(file, `"${key}" must be a list`);
  return value as Json[];
}

function optionalList(data: Json, key: string): unknown[] {
  const value = data[key];
  return Array.isArray(value) ? value : [];
}

function requireIcon(data: Json, file: string): IconName {
  const icon = requireString(data, "icon", file);
  if (!isIconName(icon)) throw new ContentError(file, `unknown icon "${icon}"`);
  return icon;
}

/** Entries with an explicit order come first (ascending); the rest follow alphabetically. */
function byOrderThenLabel<T>(
  order: (item: T) => number | undefined,
  label: (item: T) => string,
) {
  return (a: T, b: T) => {
    const oa = order(a) ?? Number.POSITIVE_INFINITY;
    const ob = order(b) ?? Number.POSITIVE_INFINITY;
    return oa === ob ? label(a).localeCompare(label(b)) : oa - ob;
  };
}

// ---------------------------------------------------------------- members

/**
 * Active members shown on the site. Anyone marked "Hide from website" is left
 * out entirely. Alumni live in their own collection (content/alumni), which the
 * site doesn't feature for now.
 */
export function getMembers(): Member[] {
  const members = readCollection("members")
    .filter(({ data }) => data.isHidden !== true)
    .map(({ slug, file, data }) => ({
      id: slug,
      name: requireString(data, "name", file),
      role: optionalString(data, "role"),
      major: optionalString(data, "major"),
      pledgeClass: optionalString(data, "pledgeClass"),
      photo: optionalString(data, "photo"),
      linkedin: optionalUrl(data, "linkedin"),
      description: optionalString(data, "description"),
      // A role from the dropdown is what puts someone on the exec board.
      isExec: optionalString(data, "role") !== undefined,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return withCoTitles(members);
}

/** Two people in one exec position are both shown as "Co-<position>". */
function withCoTitles(members: Member[]): Member[] {
  const holders = new Map<string, number>();
  for (const { isExec, role } of members) {
    if (isExec && role) holders.set(role, (holders.get(role) ?? 0) + 1);
  }
  return members.map((member) =>
    member.isExec && member.role
      ? { ...member, role: execTitle(member.role, holders.get(member.role) ?? 1) }
      : member,
  );
}

export function getExecBoard(): Member[] {
  return getMembers()
    .filter((member) => member.isExec)
    .sort(
      (a, b) =>
        execPositionRank(a.role?.replace(/^Co-/, "")) - execPositionRank(b.role?.replace(/^Co-/, "")) ||
        a.name.localeCompare(b.name),
    );
}

// ---------------------------------------------------------------- careers

/** AZ groups for the careers page; pass includeHidden for editor tools that list every group. */
export function getAzGroups({ includeHidden = false } = {}): AzGroup[] {
  const mentors = new Map(getMentors().map((mentor) => [mentor.id, mentor]));
  const groups = readCollection("az-groups").map(({ slug, file, data }) => ({
    id: slug,
    badge: requireString(data, "badge", file),
    title: requireString(data, "title", file),
    track: requireString(data, "track", file),
    tagline: requireString(data, "tagline", file),
    benefits: requireList(data, "benefits", file).map((benefit) => ({
      title: requireString(benefit, "title", file),
      description: requireString(benefit, "description", file),
    })),
    hidden: data.hidden === true,
    order: optionalNumber(data, "order"),
    // Deleting a mentor in the editor leaves their id in group lists; skip it
    // rather than failing the build over an entry that is gone on purpose.
    mentors: optionalList(data, "mentors").flatMap((id) => {
      const mentor = typeof id === "string" ? mentors.get(id) : undefined;
      if (!mentor) console.warn(`content/${file}: skipping unknown mentor "${String(id)}"`);
      return mentor ? [mentor] : [];
    }),
  }));

  return groups
    .filter((group) => includeHidden || !group.hidden)
    .sort(
      byOrderThenLabel(
        (g) => g.order,
        (g) => g.title,
      ),
    );
}

function getMentors(): Mentor[] {
  return readCollection("mentors").map(({ slug, file, data }) => ({
    id: slug,
    name: requireString(data, "name", file),
    photo: optionalString(data, "photo"),
    linkedin: optionalUrl(data, "linkedin"),
    description: optionalString(data, "description"),
  }));
}

export function getCareersContent(): {
  azGroupsIntro: string;
  testimonials: Testimonial[];
} {
  const file = "careers.json";
  const data = readJson(file);
  return {
    azGroupsIntro: requireString(data, "azGroupsIntro", file),
    testimonials: requireList(data, "testimonials", file).map((t, i) => ({
      id: String(i + 1),
      name: requireString(t, "name", file),
      photo: requireString(t, "photo", file),
      quote: requireString(t, "quote", file),
      title: requireString(t, "title", file),
    })),
  };
}

// ---------------------------------------------------------------- shared lists

export function getCompanies(): Company[] {
  const file = "companies.json";
  return requireList(readJson(file), "companies", file).map((c, i) => ({
    id: String(i + 1),
    name: requireString(c, "name", file),
    logo: requireString(c, "logo", file),
  }));
}

export function getGallery(): Photo[] {
  const file = "gallery.json";
  return requireList(readJson(file), "photos", file).map((p, i) => ({
    id: String(i + 1),
    src: requireString(p, "src", file),
    alt: requireString(p, "alt", file),
  }));
}

// ---------------------------------------------------------------- recruitment

export interface IconCard {
  id: string;
  title: string;
  description: string;
  icon: IconName;
}

export interface Requirement {
  id: string;
  title: string;
  subtitle: string;
  icon: IconName;
}

export interface RecruitmentContent {
  semester: string;
  applicationFormUrl: string | null;
  /** ISO timestamp; null when no deadline is announced. */
  applicationDeadline: string | null;
  events: Event[];
  whyJoin: IconCard[];
  values: IconCard[];
  eligibility: Requirement[];
  eligibilityNote: string | null;
  faq: FAQ[];
}

export function getRecruitment(): RecruitmentContent {
  const file = "recruitment.json";
  const data = readJson(file);

  const rawDeadline = optionalString(data, "applicationDeadline");
  const deadline = rawDeadline ? pacificTimeToIso(rawDeadline) : null;
  if (rawDeadline && deadline === null) {
    throw new ContentError(
      file,
      `"applicationDeadline" is not a valid date: ${rawDeadline}`,
    );
  }

  const iconCards = (key: string): IconCard[] =>
    requireList(data, key, file).map((card, i) => ({
      id: String(i + 1),
      title: requireString(card, "title", file),
      description: requireString(card, "description", file),
      icon: requireIcon(card, file),
    }));

  return {
    semester: requireString(data, "semester", file),
    applicationFormUrl: optionalString(data, "applicationFormUrl") ?? null,
    applicationDeadline: deadline,
    events: requireList(data, "events", file).map((e, i) => ({
      id: String(i + 1),
      name: requireString(e, "name", file),
      date: requireString(e, "date", file),
      time: optionalString(e, "time"),
      location: optionalString(e, "location"),
      description: requireString(e, "description", file),
    })),
    whyJoin: iconCards("whyJoin"),
    values: iconCards("values"),
    eligibility: requireList(data, "eligibility", file).map((r, i) => ({
      id: String(i + 1),
      title: requireString(r, "title", file),
      subtitle: requireString(r, "subtitle", file),
      icon: requireIcon(r, file),
    })),
    eligibilityNote: optionalString(data, "eligibilityNote") ?? null,
    faq: requireList(data, "faq", file).map((q, i) => ({
      id: String(i + 1),
      question: requireString(q, "question", file),
      answer: requireString(q, "answer", file),
    })),
  };
}

// ---------------------------------------------------------------- site-wide

export interface Stat {
  value: string;
  label: string;
}

export interface SiteSettings {
  heroTagline: string;
  heroSubtitle: string;
  aboutHeading: string;
  aboutParagraphs: string[];
  stats: Stat[];
  footerTagline: string;
  contactEmail: string;
  instagramHandle: string | null;
}

export function getSiteSettings(): SiteSettings {
  const file = "settings.json";
  const data = readJson(file);
  const paragraphs = requireList(data, "aboutParagraphs", file);
  if (!paragraphs.every((p) => typeof p === "string")) {
    throw new ContentError(file, `"aboutParagraphs" must be a list of text`);
  }
  return {
    heroTagline: requireString(data, "heroTagline", file),
    heroSubtitle: requireString(data, "heroSubtitle", file),
    aboutHeading: requireString(data, "aboutHeading", file),
    aboutParagraphs: paragraphs as unknown as string[],
    stats: requireList(data, "stats", file).map((s) => ({
      value: requireString(s, "value", file),
      label: requireString(s, "label", file),
    })),
    footerTagline: requireString(data, "footerTagline", file),
    contactEmail: requireString(data, "contactEmail", file),
    instagramHandle:
      optionalString(data, "instagramHandle")?.replace(/^@/, "") ?? null,
  };
}

export function getHomeContent(): { whatYouGet: IconCard[] } {
  const file = "home.json";
  const data = readJson(file);
  return {
    whatYouGet: requireList(data, "whatYouGet", file).map((card, i) => ({
      id: String(i + 1),
      title: requireString(card, "title", file),
      description: requireString(card, "description", file),
      icon: requireIcon(card, file),
    })),
  };
}
