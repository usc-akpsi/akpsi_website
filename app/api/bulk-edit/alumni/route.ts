import { ImportError, type FileChange } from "@/lib/import/server";
import {
  bulkErrorResponse,
  commitMessage,
  moveFiles,
  openBulkStore,
  photoDeletion,
  plural,
  readEntries,
  selectedEntries,
  text,
  type Entry,
} from "@/lib/bulk/server";

export interface BulkAlumnus {
  slug: string;
  name: string;
  pledgeClass?: string;
  major?: string;
  photo?: string;
}

export interface BulkAlumniResponse {
  alumni: BulkAlumnus[];
  done?: string;
  commitUrl?: string;
}

export type AlumniAction = { action: "members" | "delete"; slugs: string[] };

function listAlumni(entries: Entry[]): BulkAlumnus[] {
  return entries.map(({ slug, data }) => ({
    slug,
    name: text(data, "name") ?? slug,
    pledgeClass: text(data, "pledgeClass"),
    major: text(data, "major"),
    photo: text(data, "photo"),
  }));
}

export async function GET() {
  try {
    const store = await openBulkStore();
    return Response.json({ alumni: listAlumni(await readEntries(store, "content/alumni")) } satisfies BulkAlumniResponse);
  } catch (error) {
    return bulkErrorResponse(error, "alumni");
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as AlumniAction | null;
    if (!body || typeof body !== "object") throw new ImportError("Bad request", 400);
    if (body.action !== "members" && body.action !== "delete") throw new ImportError("Unknown action", 400);
    const store = await openBulkStore();
    const entries = await readEntries(store, "content/alumni");
    const selected = selectedEntries(body.slugs, entries, "alumnus");
    const count = plural(selected.length, "person");

    let summary: string;
    let files: FileChange[];
    if (body.action === "members") {
      summary = `Move ${count} back to members`;
      files = await moveFiles(store, "content/alumni", "content/members", selected);
    } else {
      summary = `Delete ${count} from alumni`;
      // Alumni keep their photos under assets/members (see keystatic.config.ts).
      const photos = await Promise.all(selected.map((e) => photoDeletion(store, "members", e.data.photo)));
      files = [
        ...selected.map((e): FileChange => ({ path: `content/alumni/${e.slug}.json`, delete: true })),
        ...photos.flat(),
      ];
    }

    const names = selected.map((e) => text(e.data, "name") ?? e.slug);
    const { commitUrl } = await store.write(files, commitMessage(summary, store, names));
    const gone = new Set(selected.map((e) => e.slug));
    return Response.json({
      alumni: listAlumni(entries.filter((e) => !gone.has(e.slug))),
      done: `${summary}. ${store.actor === "local editor" ? "Saved." : "Saved; the site updates in about a minute."}`,
      commitUrl,
    } satisfies BulkAlumniResponse);
  } catch (error) {
    return bulkErrorResponse(error, "alumni");
  }
}
