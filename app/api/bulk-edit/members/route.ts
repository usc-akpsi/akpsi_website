import { ImportError, type ContentStore, type FileChange } from "@/lib/import/server";
import { normalizePledgeClass } from "@/lib/import/members";
import {
  bulkErrorResponse,
  commitMessage,
  jsonFile,
  moveFiles,
  openBulkStore,
  photoDeletion,
  plural,
  readEntries,
  selectedEntries,
  text,
  type Entry,
} from "@/lib/bulk/server";

export interface BulkMember {
  slug: string;
  name: string;
  pledgeClass?: string;
  major?: string;
  role?: string;
  isExec: boolean;
  /** "Hide from website": kept in the editor, left off every page. */
  isHidden: boolean;
  photo?: string;
  hasBio: boolean;
  hasLinkedin: boolean;
  /** Also on the AZ pages; deleting the member leaves that AZ mentor entry alone. */
  isMentor: boolean;
}

export interface BulkMembersResponse {
  members: BulkMember[];
  done?: string;
  commitUrl?: string;
}

export type MemberAction =
  | { action: "alumni" | "hide" | "show" | "leave-exec" | "delete"; slugs: string[] }
  | { action: "pledge-class"; slugs: string[]; pledgeClass: string };

async function listMembers(store: ContentStore, entries?: Entry[]): Promise<BulkMember[]> {
  const [members, mentors] = await Promise.all([
    entries ?? readEntries(store, "content/members"),
    store.listFiles("content/mentors"),
  ]);
  const mentorSlugs = new Set(mentors.map((f) => f.replace(/\.json$/, "")));
  return members.map(({ slug, data }) => ({
    slug,
    name: text(data, "name") ?? slug,
    pledgeClass: text(data, "pledgeClass"),
    major: text(data, "major"),
    role: text(data, "role"),
    isExec: text(data, "role") !== undefined,
    isHidden: data.isHidden === true,
    photo: text(data, "photo"),
    hasBio: text(data, "description") !== undefined,
    hasLinkedin: text(data, "linkedin") !== undefined,
    isMentor: mentorSlugs.has(slug),
  }));
}

/** The entry with only these fields changed, keeping the rest and its key order. */
function withFields(entry: Entry, changes: Record<string, unknown>, remove: string[] = []): Entry {
  const data: Record<string, unknown> = { ...entry.data, ...changes };
  for (const key of remove) delete data[key];
  return { slug: entry.slug, data };
}

interface Plan {
  summary: string;
  updated: Entry[];
  deleted: Entry[];
  /** Moved to content/alumni, with their exec role dropped. "Hide from website" stays so their photo stays unpublished. */
  toAlumni: Entry[];
}

function plan(body: MemberAction, selected: Entry[]): Plan {
  const count = plural(selected.length, "member");
  const update = (summary: string, change: (e: Entry) => Entry): Plan => ({
    summary,
    updated: selected.map(change),
    deleted: [],
    toAlumni: [],
  });
  switch (body.action) {
    case "alumni":
      return {
        summary: `Move ${count} to alumni`,
        updated: [],
        deleted: [],
        toAlumni: selected.map((e) => withFields(e, {}, ["role"])),
      };
    case "hide":
      return update(`Hide ${count} from the website`, (e) => withFields(e, { isHidden: true }));
    case "show":
      return update(`Show ${count} on the website`, (e) => withFields(e, { isHidden: false }));
    case "leave-exec":
      return update(`Remove ${count} from the exec board`, (e) =>
        withFields(e, {}, ["role"]),
      );
    case "pledge-class": {
      const pledgeClass = normalizePledgeClass(typeof body.pledgeClass === "string" ? body.pledgeClass : "");
      if (!pledgeClass) throw new ImportError("Write the pledge class like “Fall 2025”.", 400);
      return update(`Move ${count} to the ${pledgeClass} pledge class`, (e) => withFields(e, { pledgeClass }));
    }
    case "delete":
      return { summary: `Delete ${count}`, updated: [], deleted: selected, toAlumni: [] };
    default:
      throw new ImportError("Unknown action", 400);
  }
}

export async function GET() {
  try {
    const store = await openBulkStore();
    return Response.json({ members: await listMembers(store) } satisfies BulkMembersResponse);
  } catch (error) {
    return bulkErrorResponse(error, "members");
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as MemberAction | null;
    if (!body || typeof body !== "object") throw new ImportError("Bad request", 400);
    const store = await openBulkStore();
    const entries = await readEntries(store, "content/members");
    const selected = selectedEntries(body.slugs, entries, "member");
    const { summary, updated, deleted, toAlumni } = plan(body, selected);
    const photos = await Promise.all(deleted.map((e) => photoDeletion(store, "members", e.data.photo)));
    const files: FileChange[] = [
      ...updated.map((e) => jsonFile(`content/members/${e.slug}.json`, e.data)),
      ...deleted.map((e): FileChange => ({ path: `content/members/${e.slug}.json`, delete: true })),
      ...photos.flat(),
      ...(await moveFiles(store, "content/members", "content/alumni", toAlumni)),
    ];
    const names = selected.map((e) => text(e.data, "name") ?? e.slug);
    const { commitUrl } = await store.write(files, commitMessage(summary, store, names));

    // The list as it is after this save, without reading every file again.
    const changed = new Map(updated.map((e) => [e.slug, e]));
    const gone = new Set([...deleted, ...toAlumni].map((e) => e.slug));
    const after = entries.filter((e) => !gone.has(e.slug)).map((e) => changed.get(e.slug) ?? e);
    return Response.json({
      members: await listMembers(store, after),
      done: `${summary}. ${store.actor === "local editor" ? "Saved." : "Saved; the site updates in about a minute."}`,
      commitUrl,
    } satisfies BulkMembersResponse);
  } catch (error) {
    return bulkErrorResponse(error, "members");
  }
}
