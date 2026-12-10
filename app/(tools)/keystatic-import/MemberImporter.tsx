"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { editorHref } from "@/lib/editor";
import type { ImportResponse, PreviewRow } from "@/app/api/member-import/route";

// The dev server reloads the page when local imports write files; keep the summary across that.
const DONE_KEY = "member-import-done";

type Phase =
  | { kind: "editing" }
  | { kind: "working"; action: "preview" | "import" }
  | { kind: "previewed"; result: ImportResponse }
  | { kind: "done"; result: ImportResponse };

interface ApiError {
  message: string;
  needsSignIn: boolean;
}

async function callImporter(action: "preview" | "import", text: string, pledgeClass: string) {
  let response: Response;
  try {
    response = await fetch("/api/member-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, text, pledgeClass }),
    });
  } catch {
    throw { message: "Couldn't reach the server. Check your connection; nothing was saved.", needsSignIn: false };
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw {
      message: data?.error ?? `The server answered ${response.status}. Nothing was saved.`,
      needsSignIn: response.status === 401,
    } satisfies ApiError;
  }
  return data as ImportResponse;
}

export default function MemberImporter() {
  const [text, setText] = useState("");
  const [pledgeClass, setPledgeClass] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(DONE_KEY);
    if (!saved) return;
    sessionStorage.removeItem(DONE_KEY);
    // Restores the result saved before the post-import reload. sessionStorage only
    // exists in the browser, so this can't be the initial state of a prerendered page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase({ kind: "done", result: JSON.parse(saved) as ImportResponse });
  }, []);

  const working = phase.kind === "working";
  const preview = phase.kind === "previewed" || phase.kind === "done" ? phase.result : null;
  const newRows = preview?.rows.filter((r) => r.status === "new") ?? [];

  function resetPreview() {
    if (phase.kind !== "editing") setPhase({ kind: "editing" });
    setError(null);
  }

  async function run(action: "preview" | "import") {
    setError(null);
    setPhase({ kind: "working", action });
    try {
      const result = await callImporter(action, text, pledgeClass);
      if (action === "import") sessionStorage.setItem(DONE_KEY, JSON.stringify(result));
      setPhase(action === "import" ? { kind: "done", result } : { kind: "previewed", result });
    } catch (e) {
      setError(e as ApiError);
      setPhase(preview && action === "import" ? { kind: "previewed", result: preview } : { kind: "editing" });
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold">Import new members</h1>
          <p className="mt-1 text-slate-600">
            Paste responses from the new-member Google Form to add everyone at once.
          </p>
        </div>
        <a href={editorHref("/collection/members")} className="text-sm text-blue-700 hover:underline whitespace-nowrap">
          ← Back to editor
        </a>
      </header>

      {phase.kind !== "done" && (
        <>
          <ol className="grid gap-3 sm:grid-cols-3 text-sm">
            <Step n={1} title="Share the headshots">
              In Google Drive, open the form&apos;s uploads folder → Share → General access →{" "}
              <b>Anyone with the link</b> (Viewer).
            </Step>
            <Step n={2} title="Copy the responses">
              In the response sheet, select the header row and the new people&apos;s rows, then copy (⌘C).
            </Step>
            <Step n={3} title="Paste and preview">
              Nothing is saved until you press Add. Emails and phone numbers are ignored.
            </Step>
          </ol>

          <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <label className="block max-w-xs">
              <span className="text-sm font-medium">Pledge class</span>
              <input
                value={pledgeClass}
                onChange={(e) => {
                  setPledgeClass(e.target.value);
                  resetPreview();
                }}
                placeholder="Spring 2027"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Rows from the response sheet</span>
              <textarea
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  resetPreview();
                }}
                rows={8}
                spellCheck={false}
                placeholder="Paste here (include the header row if you can)"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => run("preview")}
                disabled={working || !text.trim() || !pledgeClass.trim()}
                className="rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-40"
              >
                {working && phase.action === "preview" ? "Checking photos…" : "Preview"}
              </button>
              {working && phase.action === "preview" && (
                <span className="text-sm text-slate-500">Downloading headshots can take a few seconds per person.</span>
              )}
            </div>
          </section>
        </>
      )}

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

      {phase.kind === "done" && phase.result.committed && (
        <ImportSummary result={phase.result} onAnother={() => { setText(""); setPhase({ kind: "editing" }); }} />
      )}

      {phase.kind !== "done" && preview && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">
              <b>{newRows.length}</b> new {newRows.length === 1 ? "member" : "members"} in{" "}
              <b>{preview.pledgeClass}</b>
              {preview.rows.length > newRows.length && (
                <> · {preview.rows.length - newRows.length} already on the site (skipped)</>
              )}
              {preview.rejected.length > 0 && <> · {preview.rejected.length} rows can&apos;t be imported</>}
            </p>
            <button
              type="button"
              onClick={() => run("import")}
              disabled={working || newRows.length === 0}
              className="rounded-lg bg-blue-600 text-white px-5 py-2.5 text-sm font-medium hover:bg-blue-700 disabled:opacity-40"
            >
              {working && phase.action === "import"
                ? "Adding…"
                : `Add ${newRows.length} ${newRows.length === 1 ? "member" : "members"}`}
            </button>
          </div>

          {!preview.headerFound && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
              No header row found, so columns were read in the form&apos;s order. Check the preview carefully.
            </p>
          )}

          <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Photo</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Major</th>
                  <th className="px-4 py-3 font-medium">Bio</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.map((row) => (
                  <PreviewTableRow key={row.slug} row={row} />
                ))}
              </tbody>
            </table>
          </div>

          {preview.rejected.length > 0 && (
            <div className="text-sm bg-white rounded-xl border border-slate-200 p-4">
              <p className="font-medium mb-2">Not imported</p>
              <ul className="space-y-1 text-slate-700">
                {preview.rejected.map((r) => (
                  <li key={`${r.row}-${r.name}`}>
                    Row {r.row} · {r.name}: {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function Step({ n, title, children }: Readonly<{ n: number; title: string; children: React.ReactNode }>) {
  return (
    <li className="bg-white rounded-xl border border-slate-200 p-4">
      <p className="font-medium">
        <span className="text-blue-600 mr-1">{n}.</span>
        {title}
      </p>
      <p className="mt-1 text-slate-600">{children}</p>
    </li>
  );
}

function PreviewTableRow({ row }: Readonly<{ row: PreviewRow }>) {
  const skipped = row.status === "exists";
  const notes = [...(row.photoProblem ? [`Photo: ${row.photoProblem} A placeholder will show until one is uploaded.`] : []), ...row.warnings];
  return (
    <tr className={skipped ? "opacity-50" : undefined}>
      <td className="px-4 py-3">
        {row.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL preview
          <img src={row.thumbnail} alt="" className="w-12 h-12 rounded-lg object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- static placeholder
          <img src="/images/member-placeholder.svg" alt="" className="w-12 h-12 rounded-lg" />
        )}
      </td>
      <td className="px-4 py-3 align-top">
        <p className="font-medium">{row.name}</p>
        {row.linkedin && (
          <a href={row.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-700 hover:underline">
            LinkedIn
          </a>
        )}
        {skipped && <p className="text-xs text-slate-600 mt-1">Already on the site, skipped</p>}
      </td>
      <td className="px-4 py-3 align-top text-slate-700">{row.major ?? "—"}</td>
      <td className="px-4 py-3 align-top text-slate-700 max-w-sm">
        <p className="line-clamp-3 whitespace-pre-line">{row.description ?? "—"}</p>
      </td>
      <td className="px-4 py-3 align-top text-xs text-amber-800 max-w-xs">
        {!skipped && notes.length > 0 ? (
          <ul className="space-y-1">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
    </tr>
  );
}

function ImportSummary({ result, onAnother }: Readonly<{ result: ImportResponse; onAnother: () => void }>) {
  const committed = result.committed!;
  const missingPhotos = result.rows.filter((r) => committed.withoutPhoto.includes(r.name));
  return (
    <section className="bg-white rounded-xl border border-green-200 p-6 space-y-4">
      <h2 className="text-lg font-semibold text-green-800">
        Added {committed.added.length} {result.pledgeClass} {committed.added.length === 1 ? "member" : "members"}
      </h2>
      <p className="text-sm text-slate-700">
        {committed.commitUrl ? (
          <>
            Saved to GitHub (
            <a href={committed.commitUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
              view the change
            </a>
            ). The live site updates in a couple of minutes, once Vercel finishes deploying.
          </>
        ) : (
          <>Saved to the files on this computer. Commit them to publish.</>
        )}
      </p>
      {missingPhotos.length > 0 && (
        <div className="text-sm">
          <p className="font-medium">Still need a headshot (showing a placeholder):</p>
          <ul className="mt-1 list-disc pl-5">
            {missingPhotos.map((row) => (
              <li key={row.slug}>
                <a href={editorHref(`/collection/members/item/${row.slug}`)} className="text-blue-700 hover:underline">
                  {row.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-amber-800 bg-amber-50 rounded-lg px-4 py-2">
        Turn off link sharing on the Drive uploads folder now; the import no longer needs it.
      </p>
      <button type="button" onClick={onAnother} className="text-sm text-blue-700 hover:underline">
        Import more
      </button>
    </section>
  );
}
