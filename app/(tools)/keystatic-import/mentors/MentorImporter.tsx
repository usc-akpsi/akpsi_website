"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  DirectoryEntry,
  MentorChoices,
  MentorImportResponse,
  MentorPreviewRow,
} from "@/app/api/mentor-import/route";
import type { GroupOption } from "@/lib/import/mentors";
import { editorHref } from "@/lib/editor";
import { optimizedMemberPhoto } from "@/lib/utils";

const SKIP = "__skip__";
// The dev server reloads the page when local imports write files; keep the summary across that.
const DONE_KEY = "mentor-import-done";

type Phase =
  | { kind: "editing" }
  | { kind: "working"; action: "preview" | "import" }
  | { kind: "previewed"; result: MentorImportResponse }
  | { kind: "done"; result: MentorImportResponse };

interface ApiError {
  message: string;
  needsSignIn: boolean;
}

async function callImporter(body: { action: "preview" | "import"; text: string; group: string; choices: MentorChoices }) {
  let response: Response;
  try {
    response = await fetch("/api/mentor-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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
  return data as MentorImportResponse;
}

type RowState = "ready" | "skipped" | "exists" | "needs-member" | "needs-group";

function rowState(row: MentorPreviewRow, choices: MentorChoices, result: MentorImportResponse): RowState {
  if (choices[row.row]?.member === null) return "skipped";
  const member = choices[row.row]?.member ?? row.member;
  if (!member) return "needs-member";
  if (result.directory.find((m) => m.slug === member)?.isMentor) return "exists";
  if (!(choices[row.row]?.group ?? row.group)) return "needs-group";
  return "ready";
}

export default function MentorImporter({ groups }: Readonly<{ groups: GroupOption[] }>) {
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [choices, setChoices] = useState<MentorChoices>({});
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(DONE_KEY);
    if (!saved) return;
    sessionStorage.removeItem(DONE_KEY);
    // Restores the result saved before the post-import reload. sessionStorage only
    // exists in the browser, so this can't be the initial state of a prerendered page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase({ kind: "done", result: JSON.parse(saved) as MentorImportResponse });
  }, []);

  const working = phase.kind === "working";
  const preview = phase.kind === "previewed" ? phase.result : null;
  const states = preview ? preview.rows.map((row) => rowState(row, choices, preview)) : [];
  const readyCount = states.filter((s) => s === "ready").length;
  const blocking = states.filter((s) => s === "needs-member" || s === "needs-group").length;

  function edit() {
    if (phase.kind !== "editing") setPhase({ kind: "editing" });
    setChoices({});
    setError(null);
  }

  function choose(row: number, change: { member?: string | null; group?: string }) {
    setChoices((current) => ({ ...current, [row]: { ...current[row], ...change } }));
  }

  async function run(action: "preview" | "import") {
    const previous = preview;
    setError(null);
    setPhase({ kind: "working", action });
    try {
      const result = await callImporter({ action, text, group, choices });
      if (action === "import") {
        sessionStorage.setItem(DONE_KEY, JSON.stringify(result));
        setPhase({ kind: "done", result });
      } else {
        setPhase({ kind: "previewed", result });
      }
    } catch (e) {
      setError(e as ApiError);
      setPhase(previous ? { kind: "previewed", result: previous } : { kind: "editing" });
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold">Import AZ heads</h1>
          <p className="mt-1 text-slate-600">
            Paste names and descriptions. Each person is matched to their member profile for their LinkedIn and headshot.
          </p>
        </div>
        <a href={editorHref("/collection/mentors")} className="text-sm text-blue-700 hover:underline whitespace-nowrap">
          ← Back to editor
        </a>
      </header>

      {phase.kind === "done" && phase.result.committed ? (
        <section className="bg-white rounded-xl border border-green-200 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-green-800">
            Added {phase.result.committed.added.length} AZ{" "}
            {phase.result.committed.added.length === 1 ? "mentor" : "mentors"}
          </h2>
          <ul className="list-disc pl-5 text-sm">
            {phase.result.committed.added.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <p className="text-sm text-slate-700">
            {phase.result.committed.commitUrl ? (
              <>
                Saved to GitHub (
                <a href={phase.result.committed.commitUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
                  view the change
                </a>
                ). The live site updates in a couple of minutes, once Vercel finishes deploying.
              </>
            ) : (
              <>Saved to the files on this computer. Commit them to publish.</>
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setText("");
              edit();
            }}
            className="text-sm text-blue-700 hover:underline"
          >
            Import more
          </button>
        </section>
      ) : (
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <label className="block max-w-sm">
            <span className="text-sm font-medium">AZ group</span>
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                edit();
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose per person (or from a group column)</option>
              {(preview?.groups ?? groups).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Rows from the response sheet</span>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                edit();
              }}
              rows={6}
              spellCheck={false}
              placeholder={"Paste here: name, then description (a header row and an “AZ group” column are optional)"}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </label>
          <button
            type="button"
            onClick={() => run("preview")}
            disabled={working || !text.trim()}
            className="rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            {working && phase.action === "preview" ? "Matching names…" : "Preview"}
          </button>
        </section>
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

      {preview && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700">
              <b>{readyCount}</b> ready
              {blocking > 0 && <> · <span className="text-amber-800">{blocking} need a choice below</span></>}
              {preview.rejected.length > 0 && (
                <> · {preview.rejected.length} {preview.rejected.length === 1 ? "row" : "rows"} can&apos;t be imported</>
              )}
            </p>
            <button
              type="button"
              onClick={() => run("import")}
              disabled={working || readyCount === 0 || blocking > 0}
              className="rounded-lg bg-blue-600 text-white px-5 py-2.5 text-sm font-medium hover:bg-blue-700 disabled:opacity-40"
            >
              {working && phase.action === "import"
                ? "Adding…"
                : `Add ${readyCount} AZ ${readyCount === 1 ? "head" : "heads"}`}
            </button>
          </div>

          <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Pasted name</th>
                  <th className="px-4 py-3 font-medium">Member profile</th>
                  <th className="px-4 py-3 font-medium">AZ group</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.map((row, i) => (
                  <MentorRow
                    key={row.row}
                    row={row}
                    state={states[i]}
                    result={preview}
                    member={choices[row.row]?.member === null ? SKIP : (choices[row.row]?.member ?? row.member ?? "")}
                    group={choices[row.row]?.group ?? row.group ?? ""}
                    onMember={(value) => choose(row.row, { member: value === SKIP ? null : value })}
                    onGroup={(value) => choose(row.row, { group: value })}
                  />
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

function MentorRow({
  row,
  state,
  result,
  member,
  group,
  onMember,
  onGroup,
}: Readonly<{
  row: MentorPreviewRow;
  state: RowState;
  result: MentorImportResponse;
  member: string;
  group: string;
  onMember: (value: string) => void;
  onGroup: (value: string) => void;
}>) {
  const entry = result.directory.find((m) => m.slug === member);
  const matchSlugs = new Set(row.matches.map((m) => m.slug));
  const others = result.directory.filter((m) => !matchSlugs.has(m.slug));
  const dimmed = state === "skipped" || state === "exists";
  const label = (m: DirectoryEntry) => `${m.name}${m.pledgeClass ? ` · ${m.pledgeClass}` : ""}`;

  return (
    <tr className={dimmed ? "opacity-50" : undefined}>
      <td className="px-4 py-3 align-top font-medium">{row.name}</td>
      <td className="px-4 py-3 align-top">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- small preview of the member's site photo */}
          <img src={optimizedMemberPhoto(entry?.photo)} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0" />
          <div className="space-y-1 min-w-56">
            <select
              value={member}
              onChange={(e) => onMember(e.target.value)}
              className={`w-full rounded-lg border px-2 py-1.5 bg-white text-sm ${state === "needs-member" ? "border-amber-400 ring-2 ring-amber-200" : "border-slate-300"}`}
            >
              <option value="" disabled>
                {row.matches.length > 0 ? "Which member is this?" : "No match — choose a member"}
              </option>
              {row.matches.length > 0 && (
                <optgroup label="Similar names">
                  {row.matches.map((m) => {
                    const match = result.directory.find((d) => d.slug === m.slug)!;
                    return (
                      <option key={m.slug} value={m.slug}>
                        {label(match)}
                      </option>
                    );
                  })}
                </optgroup>
              )}
              <optgroup label="Everyone else">
                {others.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {label(m)}
                  </option>
                ))}
              </optgroup>
              <option value={SKIP}>Skip this person</option>
            </select>
            {entry && state !== "skipped" && (
              <p className="text-xs space-x-2">
                {entry.linkedin ? (
                  <a href={entry.linkedin} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                    LinkedIn
                  </a>
                ) : (
                  <span className="text-amber-800">No LinkedIn on their profile</span>
                )}
                {!entry.photo && <span className="text-amber-800">No headshot (placeholder shows)</span>}
              </p>
            )}
            {state === "exists" && <p className="text-xs text-slate-600">Already an AZ mentor, skipped</p>}
          </div>
        </div>
      </td>
      <td className="px-4 py-3 align-top">
        <select
          value={group}
          onChange={(e) => onGroup(e.target.value)}
          disabled={dimmed}
          className={`rounded-lg border px-2 py-1.5 bg-white text-sm ${state === "needs-group" ? "border-amber-400 ring-2 ring-amber-200" : "border-slate-300"}`}
        >
          <option value="" disabled>
            Choose a group
          </option>
          {result.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </td>
      <td className="px-4 py-3 align-top text-slate-700 max-w-md">
        <p className="line-clamp-3 whitespace-pre-line">{row.description ?? "—"}</p>
      </td>
    </tr>
  );
}
