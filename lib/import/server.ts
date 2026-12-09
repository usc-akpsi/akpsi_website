// Server side shared by the importers: downloads headshots from Google Drive
// and reads/writes content either in this checkout (local editor mode) or as a
// single commit on GitHub with the signed-in editor's Keystatic token.
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { EDITOR_REPO, EDITOR_STORAGE } from "@/lib/editor";
import { IMAGE_EXTENSIONS, writePhotoVariants } from "@/scripts/photo-variants.mjs";

const MAX_HEADSHOT_BYTES = 25 * 1024 * 1024;
const HEADSHOT_WIDTH = 800;
const DRIVE_TIMEOUT_MS = 20_000;

export class ImportError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ImportError";
  }
}

// ---------------------------------------------------------------- headshots

export type HeadshotResult = { ok: true; jpeg: Buffer } | { ok: false; reason: string };

/** Downloads a Drive file and normalises it to an 800px JPEG, the size the editor's uploads end up as. */
export async function fetchHeadshot(driveFileId: string): Promise<HeadshotResult> {
  const url = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveFileId)}&export=download&confirm=t`;
  let response: Response;
  try {
    response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(DRIVE_TIMEOUT_MS) });
  } catch {
    return { ok: false, reason: "Couldn't reach Google Drive. Press Preview again in a moment." };
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || contentType.includes("text/html")) {
    return {
      ok: false,
      reason: "Google Drive didn't share the file. Set the uploads folder to “Anyone with the link can view”.",
    };
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (declaredLength > MAX_HEADSHOT_BYTES) {
    return { ok: false, reason: "Headshot is larger than 25 MB" };
  }

  const original = Buffer.from(await response.arrayBuffer());
  if (original.length > MAX_HEADSHOT_BYTES) return { ok: false, reason: "Headshot is larger than 25 MB" };
  try {
    const jpeg = await sharp(original)
      .rotate()
      .resize(HEADSHOT_WIDTH, HEADSHOT_WIDTH, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
    return { ok: true, jpeg };
  } catch {
    return {
      ok: false,
      reason: "The file isn't an image this site can read (iPhone HEIC photos need converting to JPG first)",
    };
  }
}

export async function thumbnailDataUrl(jpeg: Buffer): Promise<string> {
  const thumb = await sharp(jpeg).resize(96, 96, { fit: "cover" }).jpeg({ quality: 70 }).toBuffer();
  return `data:image/jpeg;base64,${thumb.toString("base64")}`;
}

/** Runs `task` over `items` with at most `limit` in flight, keeping result order. */
export async function mapWithLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------- stores

/** New contents, a copy of a file already in the site (a member's photo reused for a mentor), or a deletion. */
export type FileChange =
  | { path: string; contents: Buffer }
  | { path: string; copyFrom: string }
  | { path: string; delete: true };

type Json = Record<string, unknown>;

export interface ContentStore {
  /** Who is importing, for the commit message. */
  readonly actor: string;
  /** File names directly inside a folder such as "content/members"; empty if it doesn't exist. */
  listFiles(dir: string): Promise<string[]>;
  /** A content JSON file, or null if it doesn't exist. */
  readJson(filePath: string): Promise<Json | null>;
  write(files: FileChange[], message: string): Promise<{ commitUrl?: string }>;
}

/** Entry slugs of a collection folder ("content/members" → ["hannah-y-lee", …]). */
export async function listSlugs(store: ContentStore, dir: string): Promise<Set<string>> {
  const files = await store.listFiles(dir);
  return new Set(files.filter((n) => n.endsWith(".json")).map((n) => n.replace(/\.json$/, "")));
}

class LocalStore implements ContentStore {
  readonly actor = "local editor";
  private readonly root = process.cwd();

  async listFiles(dir: string) {
    try {
      return await fs.readdir(path.join(this.root, dir));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async readJson(filePath: string) {
    try {
      return JSON.parse(await fs.readFile(path.join(this.root, filePath), "utf8")) as Json;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async write(files: FileChange[]) {
    for (const file of files) {
      const target = path.join(this.root, file.path);
      if ("delete" in file) {
        await fs.rm(target, { force: true });
        await removeEmptyFolder(path.dirname(target));
        continue;
      }
      await fs.mkdir(path.dirname(target), { recursive: true });
      if ("copyFrom" in file) await fs.copyFile(path.join(this.root, file.copyFrom), target);
      else await fs.writeFile(target, file.contents);
    }
    // Deploys generate these in `prebuild`; locally do it now so the new
    // photos show without restarting the dev server.
    const photos = files.filter(
      (f) =>
        !("delete" in f) &&
        f.path.startsWith("assets/") &&
        IMAGE_EXTENSIONS.has(path.extname(f.path).toLowerCase()),
    );
    for (const photo of photos) await writePhotoVariants(photo.path, { root: this.root });
    return {};
  }
}

/** Keystatic keeps each photo in a folder named after the entry; drop it once empty. */
async function removeEmptyFolder(dir: string) {
  try {
    await fs.rmdir(dir);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOTEMPTY" && code !== "ENOENT" && code !== "EEXIST") throw error;
  }
}

const GITHUB_API = "https://api.github.com";

class GitHubStore implements ContentStore {
  private constructor(
    private readonly token: string,
    readonly actor: string,
    private readonly branch: string,
  ) {}

  /** Verifies the token and that its user can push, as the editor itself requires. */
  static async open(token: string): Promise<GitHubStore> {
    const repo = await githubRequest<{ default_branch: string; permissions?: { push?: boolean } }>(
      token,
      `/repos/${EDITOR_REPO.owner}/${EDITOR_REPO.name}`,
    );
    if (!repo.permissions?.push) {
      throw new ImportError(
        "Your GitHub account can't edit the website repository. Ask the webmaster to add you as a collaborator.",
        403,
      );
    }
    const user = await githubRequest<{ login: string }>(token, "/user");
    return new GitHubStore(token, `@${user.login}`, repo.default_branch);
  }

  private repoPath(suffix: string) {
    return `/repos/${EDITOR_REPO.owner}/${EDITOR_REPO.name}${suffix}`;
  }

  private contentsPath(filePath: string) {
    const encoded = filePath.split("/").map(encodeURIComponent).join("/");
    return this.repoPath(`/contents/${encoded}?ref=${encodeURIComponent(this.branch)}`);
  }

  async listFiles(dir: string) {
    try {
      const entries = await githubRequest<{ name: string }[]>(this.token, this.contentsPath(dir));
      return entries.map((e) => e.name);
    } catch (error) {
      if (error instanceof ImportError && error.status === 404) return [];
      throw error;
    }
  }

  async readJson(filePath: string) {
    try {
      const file = await githubRequest<{ content: string; encoding: string }>(this.token, this.contentsPath(filePath));
      return JSON.parse(Buffer.from(file.content, "base64").toString("utf8")) as Json;
    } catch (error) {
      if (error instanceof ImportError && error.status === 404) return null;
      throw error;
    }
  }

  /** A copy points the new path at the existing blob, so no photo bytes are re-uploaded; null deletes. */
  private async blobSha(file: FileChange): Promise<string | null> {
    if ("delete" in file) return null;
    if ("copyFrom" in file) {
      const existing = await githubRequest<{ sha: string }>(this.token, this.contentsPath(file.copyFrom));
      return existing.sha;
    }
    const blob = await githubRequest<{ sha: string }>(this.token, this.repoPath("/git/blobs"), {
      method: "POST",
      body: { content: file.contents.toString("base64"), encoding: "base64" },
    });
    return blob.sha;
  }

  async write(files: FileChange[], message: string) {
    const shas = await mapWithLimit(files, 4, (file) => this.blobSha(file));
    const treeEntries = files.map((file, i) => ({ path: file.path, mode: "100644", type: "blob", sha: shas[i] }));

    // Someone may save in the editor while we upload; rebuild on the new head once.
    for (let attempt = 0; attempt < 2; attempt++) {
      const ref = await githubRequest<{ object: { sha: string } }>(
        this.token,
        this.repoPath(`/git/ref/heads/${encodeURIComponent(this.branch)}`),
      );
      const head = await githubRequest<{ tree: { sha: string } }>(
        this.token,
        this.repoPath(`/git/commits/${ref.object.sha}`),
      );
      const tree = await githubRequest<{ sha: string }>(this.token, this.repoPath("/git/trees"), {
        method: "POST",
        body: { base_tree: head.tree.sha, tree: treeEntries },
      });
      const commit = await githubRequest<{ sha: string; html_url: string }>(
        this.token,
        this.repoPath("/git/commits"),
        { method: "POST", body: { message, tree: tree.sha, parents: [ref.object.sha] } },
      );
      try {
        await githubRequest(this.token, this.repoPath(`/git/refs/heads/${encodeURIComponent(this.branch)}`), {
          method: "PATCH",
          body: { sha: commit.sha, force: false },
        });
        return { commitUrl: commit.html_url };
      } catch (error) {
        const fastForwardRejected = error instanceof ImportError && error.status === 422;
        if (!fastForwardRejected || attempt === 1) throw error;
      }
    }
    throw new ImportError("Couldn't save to GitHub because the site was changing at the same time. Try again.", 409);
  }
}

export async function githubRequest<T = unknown>(
  token: string,
  apiPath: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${GITHUB_API}${apiPath}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (response.status === 401) {
    throw new ImportError("Your editor sign-in has expired. Open /keystatic, then come back and try again.", 401);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ImportError(
      `GitHub returned ${response.status} for ${init.method ?? "GET"} ${apiPath}: ${detail.slice(0, 200)}`,
      response.status,
    );
  }
  // DELETE and some PUTs answer 204 with no body.
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** The store for this request, or an error explaining why importing isn't allowed. */
export async function openStore(accessToken: string | undefined): Promise<ContentStore> {
  if (EDITOR_STORAGE === "local") {
    if (process.env.NODE_ENV !== "development") throw new ImportError("Not Found", 404);
    return new LocalStore();
  }
  if (!accessToken) {
    throw new ImportError("Sign in to the editor first: open /keystatic, then come back to this page.", 401);
  }
  return GitHubStore.open(accessToken);
}
