import { cookies } from "next/headers";
import { isEditorAvailable } from "@/lib/editor";
import {
  automaticMatch,
  findMatches,
  memberPhotoAsset,
  mentorFileContents,
  mentorSlug,
  parseMentorPaste,
  resolveGroup,
  type DirectoryMember,
  type GroupOption,
  type MatchStrength,
} from "@/lib/import/mentors";
import { normalizeLinkedin } from "@/lib/import/members";
import { ImportError, listSlugs, mapWithLimit, openStore, type ContentStore, type FileChange } from "@/lib/import/server";

const MAX_PASTE_CHARS = 200_000;
const MAX_ROWS = 40;
const READ_CONCURRENCY = 8;

export interface MentorPreviewRow {
  row: number;
  name: string;
  description?: string;
  matches: { slug: string; strength: MatchStrength }[];
  /** The member chosen for this person: the editor's choice, else the automatic match. */
  member?: string;
  group?: string;
}

export type DirectoryEntry = DirectoryMember & { isMentor: boolean };

export interface MentorImportResponse {
  groups: GroupOption[];
  /** Everyone in the member directory; isMentor marks people already on the AZ pages (skipped). */
  directory: DirectoryEntry[];
  rows: MentorPreviewRow[];
  rejected: { row: number; name: string; reason: string }[];
  headerFound: boolean;
  committed?: { added: string[]; commitUrl?: string };
}

/** Per pasted row: a member slug, null to skip the person, and/or a group id. */
export type MentorChoices = Record<number, { member?: string | null; group?: string }>;

interface RequestBody {
  action: "preview" | "import";
  text: string;
  group: string;
  choices: MentorChoices;
}

function readBody(raw: unknown): RequestBody {
  const body = raw as Partial<RequestBody> | null;
  if (body?.action !== "preview" && body?.action !== "import") throw new ImportError("Unknown action", 400);
  if (typeof body.text !== "string" || body.text.trim() === "") throw new ImportError("Paste the rows first.", 400);
  if (body.text.length > MAX_PASTE_CHARS) throw new ImportError("That paste is too large.", 413);
  const choices = body.choices && typeof body.choices === "object" ? body.choices : {};
  return { action: body.action, text: body.text, group: typeof body.group === "string" ? body.group : "", choices };
}

function optionalText(data: Record<string, unknown> | null, key: string): string | undefined {
  const value = data?.[key];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

async function readDirectory(store: ContentStore): Promise<DirectoryMember[]> {
  const slugs = [...(await listSlugs(store, "content/members"))];
  const files = await mapWithLimit(slugs, READ_CONCURRENCY, (slug) => store.readJson(`content/members/${slug}.json`));
  return slugs
    .map((slug, i): DirectoryMember | null => {
      const data = files[i];
      const name = optionalText(data, "name");
      if (!name) return null;
      return {
        slug,
        name,
        pledgeClass: optionalText(data, "pledgeClass"),
        photo: optionalText(data, "photo"),
        linkedin: optionalText(data, "linkedin"),
      };
    })
    .filter((m): m is DirectoryMember => m !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function readGroups(store: ContentStore) {
  const ids = [...(await listSlugs(store, "content/az-groups"))];
  const files = await mapWithLimit(ids, READ_CONCURRENCY, (id) => store.readJson(`content/az-groups/${id}.json`));
  return ids
    .map((id, i) => {
      const badge = optionalText(files[i], "badge") ?? id;
      const track = optionalText(files[i], "track");
      const order = typeof files[i]?.order === "number" ? (files[i]!.order as number) : 99;
      return { id, label: track ? `${badge} (${track})` : badge, aliases: [badge, ...(track ? [track] : [])], order };
    })
    .sort((a, b) => a.order - b.order);
}

/** Each touched group file with the new mentors added to the end of its list, keeping its other fields as they are. */
async function groupFilesWithNewMentors(store: ContentStore, added: { group: string; slug: string }[]) {
  const byGroup = new Map<string, string[]>();
  for (const { group, slug } of added) byGroup.set(group, [...(byGroup.get(group) ?? []), slug]);
  return Promise.all(
    [...byGroup].map(async ([group, slugs]): Promise<FileChange> => {
      const path = `content/az-groups/${group}.json`;
      const data = await store.readJson(path);
      if (!data) throw new ImportError(`The AZ group "${group}" no longer exists. Preview again.`, 409);
      const current = Array.isArray(data.mentors) ? data.mentors.filter((m): m is string => typeof m === "string") : [];
      const updated = { ...data, mentors: [...current, ...slugs.filter((s) => !current.includes(s))] };
      return { path, contents: Buffer.from(`${JSON.stringify(updated, null, 2)}\n`) };
    }),
  );
}

export async function POST(request: Request) {
  if (!isEditorAvailable) return new Response("Not Found", { status: 404 });
  try {
    const body = readBody(await request.json().catch(() => null));
    const parsed = parseMentorPaste(body.text);
    if (parsed.rows.length === 0 && parsed.rejected.length === 0) {
      throw new ImportError("Couldn't find any rows in that paste.", 400);
    }
    if (parsed.rows.length > MAX_ROWS) {
      throw new ImportError(`That's ${parsed.rows.length} people; import at most ${MAX_ROWS} at a time.`, 400);
    }

    const cookieStore = await cookies();
    const store = await openStore(cookieStore.get("keystatic-gh-access-token")?.value);
    const [directory, groups, existingMentors] = await Promise.all([
      readDirectory(store),
      readGroups(store),
      listSlugs(store, "content/mentors"),
    ]);
    const bySlug = new Map(directory.map((m) => [m.slug, m]));
    const groupIds = new Set(groups.map((g) => g.id));
    const defaultGroup = groupIds.has(body.group) ? body.group : undefined;

    const rows: MentorPreviewRow[] = parsed.rows.map((row) => {
      const matches = findMatches(row.name, directory);
      const choice = body.choices[row.row] ?? {};
      const chosen =
        choice.member === null
          ? undefined
          : choice.member && bySlug.has(choice.member)
            ? choice.member
            : automaticMatch(matches)?.slug;
      const group =
        (choice.group && groupIds.has(choice.group) ? choice.group : undefined) ??
        resolveGroup(row.groupAnswer, groups) ??
        defaultGroup;
      return {
        row: row.row,
        name: row.name,
        description: row.description,
        matches: matches.map((m) => ({ slug: m.member.slug, strength: m.strength })),
        member: chosen,
        group,
      };
    });

    const response: MentorImportResponse = {
      groups: groups.map(({ id, label }) => ({ id, label })),
      directory: directory.map((m) => ({ ...m, isMentor: existingMentors.has(mentorSlug(m)) })),
      rows,
      rejected: parsed.rejected,
      headerFound: parsed.headerFound,
    };

    if (body.action === "import") {
      const unresolved = rows.filter((r) => body.choices[r.row]?.member !== null && (!r.member || !r.group));
      if (unresolved.length > 0) {
        throw new ImportError(
          `Choose who ${unresolved.map((r) => r.name).join(", ")} ${unresolved.length === 1 ? "is" : "are"} and their AZ group (or skip them) first.`,
          400,
        );
      }

      const toAdd = rows
        .filter((r) => r.member && r.group)
        .map((r) => ({ row: r, member: bySlug.get(r.member!)!, slug: mentorSlug(bySlug.get(r.member!)!) }))
        .filter(({ slug }) => !existingMentors.has(slug));
      const slugsInImport = new Set<string>();
      for (const { member, slug } of toAdd) {
        if (slugsInImport.has(slug)) throw new ImportError(`${member.name} is chosen for more than one row.`, 400);
        slugsInImport.add(slug);
      }
      if (toAdd.length === 0) throw new ImportError("Everyone here is already an AZ mentor on the site.", 400);

      const files: FileChange[] = [];
      for (const { row, member, slug } of toAdd) {
        const source = memberPhotoAsset(member);
        const photo = source ? `/images/mentors/${slug}/photo${source.slice(source.lastIndexOf("."))}` : undefined;
        if (source && photo) files.push({ path: `assets/mentors/${slug}/${photo.split("/").pop()}`, copyFrom: source });
        files.push({
          path: `content/mentors/${slug}.json`,
          contents: Buffer.from(
            mentorFileContents({
              name: member.name,
              photo,
              // Older member files hold links like "www.linkedin.com/in/x"; store a full URL.
              linkedin: member.linkedin ? (normalizeLinkedin(member.linkedin) ?? undefined) : undefined,
              description: row.description,
            }),
          ),
        });
      }

      files.push(...(await groupFilesWithNewMentors(store, toAdd.map(({ row, slug }) => ({ group: row.group!, slug })))));

      const message = `Add ${toAdd.length} AZ mentor${toAdd.length === 1 ? "" : "s"} via importer\n\nImported by ${store.actor}:\n${toAdd.map(({ member, row }) => `- ${member.name} (${row.group})`).join("\n")}`;
      const { commitUrl } = await store.write(files, message);
      response.committed = { added: toAdd.map(({ member }) => member.name), commitUrl };
    }

    return Response.json(response);
  } catch (error) {
    if (error instanceof ImportError) return Response.json({ error: error.message }, { status: error.status });
    console.error("mentor-import failed", error);
    return Response.json({ error: "Something went wrong on the server. Nothing was saved." }, { status: 500 });
  }
}
