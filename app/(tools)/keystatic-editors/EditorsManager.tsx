"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EditorsResponse } from "@/app/api/editors/route";
import { editorHref } from "@/lib/editor";

interface LoadError {
  message: string;
  needsSignIn: boolean;
}

async function callEditors(body?: object): Promise<EditorsResponse> {
  let response: Response;
  try {
    response = await fetch("/api/editors", body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { cache: "no-store" });
  } catch {
    throw { message: "Couldn't reach the server. Check your connection.", needsSignIn: false } satisfies LoadError;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw {
      message: data?.error ?? `The server answered ${response.status}.`,
      needsSignIn: response.status === 401,
    } satisfies LoadError;
  }
  return data as EditorsResponse;
}

export default function EditorsManager() {
  const [data, setData] = useState<EditorsResponse | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    callEditors().then(setData, setError);
  }, []);

  async function change(body: object, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    try {
      const result = await callEditors(body);
      setData(result);
      if ("action" in body && body.action === "invite") setUsername("");
    } catch (e) {
      setError(e as LoadError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold">Editors</h1>
          <p className="mt-1 text-slate-600">
            People who can sign in to the editor and save changes to the website.
          </p>
        </div>
        <a href={editorHref()} className="text-sm text-blue-700 hover:underline whitespace-nowrap">
          ← Back to editor
        </a>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error.message}{" "}
          {error.needsSignIn && (
            <Link href="/keystatic" className="font-medium underline">
              Open the editor
            </Link>
          )}
        </div>
      )}

      {!data && !error && <p className="text-sm text-slate-500">Loading…</p>}

      {data && (
        <>
          {data.done && (
            <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {data.done}
            </p>
          )}

          <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <h2 className="font-medium">Add an editor</h2>
            <p className="text-sm text-slate-600">
              They need a GitHub account (free at github.com/signup). GitHub emails them an invitation; once they accept,
              they can sign in at <b>/keystatic</b>.
            </p>
            <form
              className="flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                change({ action: "invite", username });
              }}
            >
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="GitHub username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={busy || !username.trim()}
                className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-40"
              >
                Invite
              </button>
            </form>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            <h2 className="font-medium px-6 py-4">Can edit ({data.editors.length})</h2>
            {data.editors.map((editor) => (
              <div key={editor.login} className="flex items-center gap-3 px-6 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- GitHub avatar */}
                <img src={editor.avatarUrl} alt="" className="w-8 h-8 rounded-full" />
                <a href={`https://github.com/${editor.login}`} target="_blank" rel="noopener noreferrer" className="flex-1 text-sm hover:underline">
                  @{editor.login}
                </a>
                {editor.isAdmin ? (
                  <span className="text-xs rounded-full bg-slate-100 px-2 py-1 text-slate-600">Admin</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      change({ action: "remove", username: editor.login }, `Remove @${editor.login}? They won't be able to save changes anymore.`)
                    }
                    className="text-sm text-red-700 hover:underline disabled:opacity-40"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </section>

          {data.invites.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
              <h2 className="font-medium px-6 py-4">Invited, waiting to accept ({data.invites.length})</h2>
              {data.invites.map((invite) => (
                <div key={invite.id} className="flex items-center gap-3 px-6 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- GitHub avatar */}
                  <img src={invite.avatarUrl} alt="" className="w-8 h-8 rounded-full" />
                  <span className="flex-1 text-sm">
                    @{invite.login}{" "}
                    <span className="text-slate-500">· invited {new Date(invite.invitedAt).toLocaleDateString()}</span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => change({ action: "cancel", id: invite.id })}
                    className="text-sm text-slate-700 hover:underline disabled:opacity-40"
                  >
                    Cancel invite
                  </button>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
