// Shared by the bulk edit APIs: read a whole collection, change entries as they
// are now on the site (not as the browser last saw them), and save every change
// as one commit through the same store the importers use.
import "server-only";
import { cookies } from "next/headers";
import { isEditorAvailable } from "@/lib/editor";
import { ImportError, listSlugs, mapWithLimit, openStore, type ContentStore, type FileChange } from "@/lib/import/server";

export type Json = Record<string, unknown>;
export interface Entry {
  slug: string;
  data: Json;
}

const READ_CONCURRENCY = 8;
const MAX_SELECTED = 300;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export async function openBulkStore(): Promise<ContentStore> {
  if (!isEditorAvailable) throw new ImportError("Not Found", 404);
  const cookieStore = await cookies();
  return openStore(cookieStore.get("keystatic-gh-access-token")?.value);
}

export async function readEntries(store: ContentStore, dir: string): Promise<Entry[]> {
  const slugs = [...(await listSlugs(store, dir))];
  const files = await mapWithLimit(slugs, READ_CONCURRENCY, (slug) => store.readJson(`${dir}/${slug}.json`));
  return slugs.flatMap((slug, i) => (files[i] ? [{ slug, data: files[i]! }] : []));
}

export function text(data: Json, key: string): string | undefined {
  const value = data[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/** Written the way Keystatic writes entries, so the editor sees no difference. */
export function jsonFile(path: string, data: Json): FileChange {
  return { path, contents: Buffer.from(`${JSON.stringify(data, null, 2)}\n`) };
}

/** Deletes the photo original behind a public path ("/images/members/x/photo.png") if it's on the site. */
export async function photoDeletion(store: ContentStore, kind: "members" | "mentors", photo: unknown) {
  if (typeof photo !== "string") return [];
  const match = photo.match(new RegExp(`^/images/${kind}/([^/]+)/([^/]+)$`));
  if (!match) return [];
  const folder = `assets/${kind}/${match[1]}`;
  const present = await store.listFiles(folder);
  return present.includes(match[2]) ? [{ path: `${folder}/${match[2]}`, delete: true } satisfies FileChange] : [];
}

/**
 * Moves entries to another collection folder (members ⇄ alumni). Photos stay
 * where they are: both collections keep them under assets/members, so the
 * photo path in each entry keeps working.
 */
export async function moveFiles(store: ContentStore, from: string, to: string, entries: Entry[]): Promise<FileChange[]> {
  const taken = await listSlugs(store, to);
  const clashes = entries.filter((e) => taken.has(e.slug)).map((e) => e.slug);
  if (clashes.length > 0) {
    throw new ImportError(`${to} already has an entry named ${clashes.join(", ")}. Rename or delete it first.`, 409);
  }
  return entries.flatMap((e): FileChange[] => [
    jsonFile(`${to}/${e.slug}.json`, e.data),
    { path: `${from}/${e.slug}.json`, delete: true },
  ]);
}

/** The entries the request names, checked against what's on the site now. */
export function selectedEntries(raw: unknown, entries: Entry[], noun: string): Entry[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new ImportError(`Select at least one ${noun} first.`, 400);
  if (raw.length > MAX_SELECTED) throw new ImportError(`Select at most ${MAX_SELECTED} at a time.`, 400);
  if (!raw.every((s) => typeof s === "string" && SLUG_PATTERN.test(s))) throw new ImportError("Bad selection.", 400);
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  const missing = raw.filter((s) => !bySlug.has(s));
  if (missing.length > 0) {
    throw new ImportError(`Someone else changed this list (${missing.join(", ")} is gone). Reload the page and try again.`, 409);
  }
  return [...new Set(raw as string[])].map((s) => bySlug.get(s)!);
}

export function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function commitMessage(summary: string, store: ContentStore, names: string[]) {
  return `${summary} via bulk edit\n\nChanged by ${store.actor}:\n${names.map((n) => `- ${n}`).join("\n")}`;
}

export function bulkErrorResponse(error: unknown, what: string) {
  if (error instanceof ImportError) return Response.json({ error: error.message }, { status: error.status });
  console.error(`${what} bulk edit failed`, error);
  return Response.json({ error: "Something went wrong on the server. Nothing was saved." }, { status: 500 });
}
