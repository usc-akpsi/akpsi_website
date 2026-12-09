import { ImportError, type ContentStore, type FileChange } from "@/lib/import/server";
import {
  bulkErrorResponse,
  commitMessage,
  jsonFile,
  openBulkStore,
  photoDeletion,
  plural,
  readEntries,
  selectedEntries,
  text,
  type Entry,
} from "@/lib/bulk/server";

export interface BulkMentor {
  slug: string;
  name: string;
  photo?: string;
  hasBio: boolean;
  hasLinkedin: boolean;
  /** Ids of the AZ groups that list this mentor. */
  groups: string[];
}

export interface BulkGroup {
  id: string;
  label: string;
  hidden: boolean;
}

export interface BulkMentorsResponse {
  mentors: BulkMentor[];
  groups: BulkGroup[];
  done?: string;
  commitUrl?: string;
}

export type MentorAction =
  | { action: "add-to-group" | "remove-from-group"; slugs: string[]; group: string }
  | { action: "delete"; slugs: string[] };

function mentorList(group: Entry): string[] {
  return Array.isArray(group.data.mentors)
    ? group.data.mentors.filter((m): m is string => typeof m === "string")
    : [];
}

function summarize(mentors: Entry[], groups: Entry[]): BulkMentorsResponse {
  const sortedGroups = [...groups].sort(
    (a, b) => (Number(a.data.order) || 99) - (Number(b.data.order) || 99) || a.slug.localeCompare(b.slug),
  );
  return {
    groups: sortedGroups.map((g) => ({
      id: g.slug,
      label: text(g.data, "badge") ?? g.slug,
      hidden: g.data.hidden === true,
    })),
    mentors: mentors.map(({ slug, data }) => ({
      slug,
      name: text(data, "name") ?? slug,
      photo: text(data, "photo"),
      hasBio: text(data, "description") !== undefined,
      hasLinkedin: text(data, "linkedin") !== undefined,
      groups: sortedGroups.filter((g) => mentorList(g).includes(slug)).map((g) => g.slug),
    })),
  };
}

async function readAll(store: ContentStore) {
  const [mentors, groups] = await Promise.all([
    readEntries(store, "content/mentors"),
    readEntries(store, "content/az-groups"),
  ]);
  return { mentors, groups };
}

/** Group entries whose mentor list `change` alters; untouched groups aren't rewritten. */
function changedGroups(groups: Entry[], change: (group: Entry, list: string[]) => string[]): Entry[] {
  return groups.flatMap((group) => {
    const before = mentorList(group);
    const after = change(group, before);
    const same = after.length === before.length && after.every((m, i) => m === before[i]);
    return same ? [] : [{ slug: group.slug, data: { ...group.data, mentors: after } }];
  });
}

export async function GET() {
  try {
    const store = await openBulkStore();
    const { mentors, groups } = await readAll(store);
    return Response.json(summarize(mentors, groups));
  } catch (error) {
    return bulkErrorResponse(error, "mentors");
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as MentorAction | null;
    if (!body || typeof body !== "object") throw new ImportError("Bad request", 400);
    const store = await openBulkStore();
    const { mentors, groups } = await readAll(store);
    const selected = selectedEntries(body.slugs, mentors, "mentor");
    const slugs = new Set(selected.map((e) => e.slug));
    const count = plural(selected.length, "mentor");

    let summary: string;
    let updatedGroups: Entry[];
    let deleted: Entry[] = [];
    if (body.action === "add-to-group" || body.action === "remove-from-group") {
      const target = groups.find((g) => g.slug === body.group);
      if (!target) throw new ImportError("Choose an AZ group.", 400);
      const label = text(target.data, "badge") ?? target.slug;
      if (body.action === "add-to-group") {
        summary = `Add ${count} to ${label}`;
        updatedGroups = changedGroups([target], (_, list) => [
          ...list,
          ...selected.map((e) => e.slug).filter((s) => !list.includes(s)),
        ]);
      } else {
        summary = `Remove ${count} from ${label}`;
        updatedGroups = changedGroups([target], (_, list) => list.filter((s) => !slugs.has(s)));
      }
      if (updatedGroups.length === 0) {
        throw new ImportError(
          body.action === "add-to-group" ? `They're all in ${label} already.` : `None of them are in ${label}.`,
          400,
        );
      }
    } else if (body.action === "delete") {
      summary = `Delete ${count}`;
      deleted = selected;
      // A group listing a deleted mentor would point at nothing; take them out everywhere.
      updatedGroups = changedGroups(groups, (_, list) => list.filter((s) => !slugs.has(s)));
    } else {
      throw new ImportError("Unknown action", 400);
    }

    const photos = await Promise.all(deleted.map((e) => photoDeletion(store, "mentors", e.data.photo)));
    const files: FileChange[] = [
      ...updatedGroups.map((g) => jsonFile(`content/az-groups/${g.slug}.json`, g.data)),
      ...deleted.map((e): FileChange => ({ path: `content/mentors/${e.slug}.json`, delete: true })),
      ...photos.flat(),
    ];
    const names = selected.map((e) => text(e.data, "name") ?? e.slug);
    const { commitUrl } = await store.write(files, commitMessage(summary, store, names));

    const changed = new Map(updatedGroups.map((g) => [g.slug, g]));
    const gone = new Set(deleted.map((e) => e.slug));
    return Response.json({
      ...summarize(
        mentors.filter((e) => !gone.has(e.slug)),
        groups.map((g) => changed.get(g.slug) ?? g),
      ),
      done: `${summary}. ${store.actor === "local editor" ? "Saved." : "Saved; the site updates in about a minute."}`,
      commitUrl,
    } satisfies BulkMentorsResponse);
  } catch (error) {
    return bulkErrorResponse(error, "mentors");
  }
}
