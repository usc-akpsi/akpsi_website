import { cookies } from "next/headers";
import { isEditorAvailable } from "@/lib/editor";
import {
  memberFileContents,
  memberFileData,
  normalizePledgeClass,
  parseFormPaste,
  type ParsedRow,
} from "@/lib/import/members";
import {
  fetchHeadshot,
  ImportError,
  listSlugs,
  mapWithLimit,
  openStore,
  thumbnailDataUrl,
  type FileChange,
} from "@/lib/import/server";

// Headshots download one Drive file each; a 30-person class takes ~20s.
export const maxDuration = 120;

const MAX_PASTE_CHARS = 500_000;
const MAX_ROWS = 80;
const DRIVE_CONCURRENCY = 4;

export interface PreviewRow {
  row: number;
  name: string;
  slug: string;
  major?: string;
  linkedin?: string;
  description?: string;
  /** Small data URL when the headshot downloaded, so the preview shows the real photo. */
  thumbnail?: string;
  photoProblem?: string;
  warnings: string[];
  status: "new" | "exists";
}

export interface ImportResponse {
  pledgeClass: string;
  rows: PreviewRow[];
  rejected: { row: number; name: string; reason: string }[];
  headerFound: boolean;
  /** Set only by the import action. */
  committed?: { added: string[]; withoutPhoto: string[]; commitUrl?: string };
}

interface RequestBody {
  action: "preview" | "import";
  text: string;
  pledgeClass: string;
}

function readBody(raw: unknown): RequestBody {
  const body = raw as Partial<RequestBody> | null;
  if (body?.action !== "preview" && body?.action !== "import") throw new ImportError("Unknown action", 400);
  if (typeof body.text !== "string" || body.text.trim() === "") {
    throw new ImportError("Paste the rows from the response sheet first.", 400);
  }
  if (body.text.length > MAX_PASTE_CHARS) throw new ImportError("That paste is too large.", 413);
  if (typeof body.pledgeClass !== "string") throw new ImportError("Enter the pledge class.", 400);
  return { action: body.action, text: body.text, pledgeClass: body.pledgeClass };
}

export async function POST(request: Request) {
  if (!isEditorAvailable) return new Response("Not Found", { status: 404 });
  try {
    const body = readBody(await request.json().catch(() => null));
    const pledgeClass = normalizePledgeClass(body.pledgeClass);
    if (!pledgeClass) throw new ImportError("Pledge class should look like “Spring 2027”.", 400);

    const parsed = parseFormPaste(body.text);
    if (parsed.rows.length === 0 && parsed.rejected.length === 0) {
      throw new ImportError("Couldn't find any rows in that paste.", 400);
    }
    if (parsed.rows.length > MAX_ROWS) {
      throw new ImportError(`That's ${parsed.rows.length} people; import at most ${MAX_ROWS} at a time.`, 400);
    }

    const cookieStore = await cookies();
    const store = await openStore(cookieStore.get("keystatic-gh-access-token")?.value);
    const existing = await listSlugs(store, "content/members");

    const headshots = await mapWithLimit(parsed.rows, DRIVE_CONCURRENCY, async (row) =>
      row.headshotDriveId && !existing.has(row.slug) ? fetchHeadshot(row.headshotDriveId) : null,
    );

    const rows: PreviewRow[] = await Promise.all(
      parsed.rows.map(async (row, i) => {
        const headshot = headshots[i];
        return {
          row: row.row,
          name: row.name,
          slug: row.slug,
          major: row.major,
          linkedin: row.linkedin,
          description: row.description,
          thumbnail: headshot?.ok ? await thumbnailDataUrl(headshot.jpeg) : undefined,
          photoProblem: headshot && !headshot.ok ? headshot.reason : undefined,
          warnings: row.warnings,
          status: existing.has(row.slug) ? "exists" : "new",
        };
      }),
    );

    const response: ImportResponse = {
      pledgeClass,
      rows,
      rejected: parsed.rejected,
      headerFound: parsed.headerFound,
    };

    if (body.action === "import") {
      const toAdd = parsed.rows
        .map((row, i) => ({ row, headshot: headshots[i] }))
        .filter(({ row }) => !existing.has(row.slug));
      if (toAdd.length === 0) throw new ImportError("Everyone in this paste is already on the site.", 400);

      const files: FileChange[] = [];
      const withoutPhoto: string[] = [];
      for (const { row, headshot } of toAdd) {
        let photo: string | undefined;
        if (headshot?.ok) {
          photo = `/images/members/${row.slug}/photo.jpg`;
          files.push({ path: `assets/members/${row.slug}/photo.jpg`, contents: headshot.jpeg });
        } else {
          withoutPhoto.push(row.name);
        }
        files.push({
          path: `content/members/${row.slug}.json`,
          contents: Buffer.from(memberFileContents(memberFileData(row as ParsedRow, pledgeClass, photo))),
        });
      }

      const message = `Add ${toAdd.length} ${pledgeClass} member${toAdd.length === 1 ? "" : "s"} via importer\n\nImported by ${store.actor}:\n${toAdd.map(({ row }) => `- ${row.name}`).join("\n")}`;
      const { commitUrl } = await store.write(files, message);
      response.committed = { added: toAdd.map(({ row }) => row.name), withoutPhoto, commitUrl };
    }

    return Response.json(response);
  } catch (error) {
    if (error instanceof ImportError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("member-import failed", error);
    return Response.json({ error: "Something went wrong on the server. Nothing was saved." }, { status: 500 });
  }
}
