// Manages who can edit the site. Editing rights are GitHub write access to the
// repository, so this lists and changes the repo's collaborators with the
// signed-in editor's own token: GitHub itself only lets the repo's admin (the
// usc-akpsi account) invite or remove people.
import { cookies } from "next/headers";
import { EDITOR_REPO, EDITOR_STORAGE } from "@/lib/editor";
import { githubRequest, ImportError } from "@/lib/import/server";

const REPO = `/repos/${EDITOR_REPO.owner}/${EDITOR_REPO.name}`;
const USERNAME = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export interface Editor {
  login: string;
  avatarUrl: string;
  isAdmin: boolean;
}

export interface PendingInvite {
  id: number;
  login: string;
  avatarUrl: string;
  invitedAt: string;
}

export interface EditorsResponse {
  viewer: string;
  editors: Editor[];
  invites: PendingInvite[];
  /** Set by a successful change, for the confirmation message. */
  done?: string;
}

interface GitHubUser {
  login: string;
  avatar_url: string;
}

async function signedInAdmin(): Promise<{ token: string; viewer: string }> {
  if (EDITOR_STORAGE !== "github") {
    throw new ImportError("Editors are managed on the live site, where the editor saves to GitHub.", 404);
  }
  const token = (await cookies()).get("keystatic-gh-access-token")?.value;
  if (!token) throw new ImportError("Sign in to the editor first: open /keystatic, then come back to this page.", 401);

  const [repo, user] = await Promise.all([
    githubRequest<{ permissions?: { admin?: boolean } }>(token, REPO),
    githubRequest<GitHubUser>(token, "/user"),
  ]);
  if (!repo.permissions?.admin) {
    throw new ImportError(
      `Only the ${EDITOR_REPO.owner} account can manage editors. You're signed in as @${user.login}.`,
      403,
    );
  }
  return { token, viewer: user.login };
}

async function listEditors(token: string, viewer: string): Promise<EditorsResponse> {
  const [collaborators, invitations] = await Promise.all([
    githubRequest<(GitHubUser & { permissions?: { admin?: boolean } })[]>(
      token,
      `${REPO}/collaborators?affiliation=all&per_page=100`,
    ),
    githubRequest<{ id: number; created_at: string; invitee: GitHubUser | null }[]>(
      token,
      `${REPO}/invitations?per_page=100`,
    ),
  ]);
  return {
    viewer,
    editors: collaborators
      .map((c) => ({ login: c.login, avatarUrl: c.avatar_url, isAdmin: c.permissions?.admin === true }))
      .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || a.login.localeCompare(b.login)),
    invites: invitations
      .filter((i) => i.invitee)
      .map((i) => ({ id: i.id, login: i.invitee!.login, avatarUrl: i.invitee!.avatar_url, invitedAt: i.created_at })),
  };
}

function cleanUsername(value: unknown): string {
  const username = typeof value === "string" ? value.trim().replace(/^@/, "") : "";
  if (!USERNAME.test(username)) throw new ImportError("Enter a GitHub username, like “octocat”.", 400);
  return username;
}

async function invite(token: string, raw: unknown): Promise<string> {
  const username = cleanUsername(raw);
  let user: GitHubUser;
  try {
    user = await githubRequest<GitHubUser>(token, `/users/${username}`);
  } catch (error) {
    if (error instanceof ImportError && error.status === 404) {
      throw new ImportError(`There's no GitHub account named “${username}”. Check the spelling.`, 400);
    }
    throw error;
  }
  // 201 creates an invitation; 204 means they can already edit.
  const created = await githubRequest<{ id: number } | undefined>(token, `${REPO}/collaborators/${user.login}`, {
    method: "PUT",
    body: { permission: "push" },
  });
  return created
    ? `Invited @${user.login}. They can edit once they accept the email from GitHub (or github.com/notifications).`
    : `@${user.login} can already edit.`;
}

async function remove(token: string, viewer: string, raw: unknown): Promise<string> {
  const login = cleanUsername(raw);
  if (login.toLowerCase() === viewer.toLowerCase() || login.toLowerCase() === EDITOR_REPO.owner.toLowerCase()) {
    throw new ImportError(`The ${EDITOR_REPO.owner} account can't remove itself.`, 400);
  }
  await githubRequest(token, `${REPO}/collaborators/${login}`, { method: "DELETE" });
  return `Removed @${login}. They can no longer save changes.`;
}

async function cancelInvite(token: string, raw: unknown): Promise<string> {
  const id = typeof raw === "number" && Number.isInteger(raw) ? raw : NaN;
  if (Number.isNaN(id)) throw new ImportError("Unknown invitation.", 400);
  await githubRequest(token, `${REPO}/invitations/${id}`, { method: "DELETE" });
  return "Cancelled the invitation.";
}

function errorResponse(error: unknown) {
  if (error instanceof ImportError) {
    // A 403 from GitHub on these calls means the editor app lacks the Administration permission.
    const message =
      error.status === 403 && error.message.startsWith("GitHub returned 403")
        ? "GitHub refused: the editor's GitHub app needs the “Administration: Read and write” permission (see docs/cms-setup.md)."
        : error.message;
    return Response.json({ error: message }, { status: error.status });
  }
  console.error("editors failed", error);
  return Response.json({ error: "Something went wrong on the server. Nothing was changed." }, { status: 500 });
}

export async function GET(request: Request) {
  // ?check=1: whether to offer "Manage editors" in the editor's account menu.
  if (new URL(request.url).searchParams.has("check")) {
    try {
      await signedInAdmin();
      return Response.json({ isAdmin: true });
    } catch (error) {
      if (error instanceof ImportError && [401, 403, 404].includes(error.status)) return Response.json({ isAdmin: false });
      return errorResponse(error);
    }
  }
  try {
    const { token, viewer } = await signedInAdmin();
    return Response.json(await listEditors(token, viewer));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { token, viewer } = await signedInAdmin();
    const body = (await request.json().catch(() => null)) as { action?: string; username?: unknown; id?: unknown } | null;
    let done: string;
    if (body?.action === "invite") done = await invite(token, body.username);
    else if (body?.action === "remove") done = await remove(token, viewer, body.username);
    else if (body?.action === "cancel") done = await cancelInvite(token, body.id);
    else throw new ImportError("Unknown action", 400);
    return Response.json({ ...(await listEditors(token, viewer)), done });
  } catch (error) {
    return errorResponse(error);
  }
}
