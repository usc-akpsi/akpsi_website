"use client";

import { useMemo, useState } from "react";
import type { AlumniAction, BulkAlumniResponse, BulkAlumnus } from "@/app/api/bulk-edit/alumni/route";
import { editorHref } from "@/lib/editor";
import {
  Avatar,
  buttonClass,
  dangerButtonClass,
  inputClass,
  Messages,
  nameList,
  PageHeader,
  SelectBox,
  toggled,
  useBulkApi,
} from "../shared";

const NO_CLASS = "No pledge class";
const SEASONS: Record<string, number> = { spring: 0, summer: 1, fall: 2 };

/** "Spring 2024" → a number that sorts classes by when they pledged; unknown ones last. */
function classRank(pledgeClass: string): number {
  const match = pledgeClass.match(/^(spring|summer|fall)\s+(\d{4})$/i);
  return match ? Number(match[2]) * 3 + SEASONS[match[1].toLowerCase()] : Number.POSITIVE_INFINITY;
}

export default function BulkAlumni() {
  const { data, error, busy, run } = useBulkApi<BulkAlumniResponse>("/api/bulk-edit/alumni");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");

  const alumni = useMemo(() => data?.alumni ?? [], [data]);

  const sections = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const groups = new Map<string, BulkAlumnus[]>();
    for (const a of alumni) {
      if (!words.every((w) => `${a.name} ${a.major ?? ""}`.toLowerCase().includes(w))) continue;
      const key = a.pledgeClass ?? NO_CLASS;
      groups.set(key, [...(groups.get(key) ?? []), a]);
    }
    return [...groups]
      .sort(([a], [b]) => classRank(a) - classRank(b) || a.localeCompare(b))
      .map(([title, rows]) => ({ title, rows: rows.sort((x, y) => x.name.localeCompare(y.name)) }));
  }, [alumni, query]);
  const shown = sections.flatMap((s) => s.rows);

  // Selections can outlive a search; act only on alumni still listed.
  const chosen = alumni.filter((a) => selected.has(a.slug));
  const count = chosen.length;
  const them = count === 1 ? chosen[0]?.name : `${count} people`;
  const select = (slugs: string[], checked: boolean) => setSelected((s) => toggled(s, slugs, checked));

  async function act(action: AlumniAction["action"], question: string) {
    const saved = await run({ action, slugs: chosen.map((a) => a.slug) }, `${question}\n\n${nameList(chosen.map((a) => a.name))}`);
    if (saved) setSelected(new Set());
  }

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <PageHeader
        title="Alumni"
        intro="Select people to move them back to Members or delete them. Each change is saved as one update to the site."
        backPath="/collection/alumni"
      />
      <Messages error={error} saved={data} />
      {!data && !error && <p className="text-sm text-slate-500">Loading…</p>}

      {data && (
        <>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Search
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or major" className={inputClass} />
          </label>

          <section className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
            <SelectBox slugs={shown.map((a) => a.slug)} selected={selected} onChange={select} label="Select everyone shown" />
            <span className="mr-2 text-sm text-slate-600">
              {count === 0 ? `${shown.length} shown` : `${count} selected`}
              {count > 0 && (
                <button type="button" onClick={() => setSelected(new Set())} className="ml-2 text-blue-700 hover:underline">
                  Clear
                </button>
              )}
            </span>
            {count > 0 && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  className={buttonClass}
                  onClick={() => act("members", `Move ${them} back to Members? They show on the website again.`)}
                >
                  Move back to Members
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={dangerButtonClass}
                  onClick={() => act("delete", `Delete ${them}? Their entries and photos are removed.`)}
                >
                  Delete
                </button>
                {busy && <span className="text-sm text-slate-500">Saving…</span>}
              </>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            {shown.length === 0 && (
              <p className="px-6 py-8 text-center text-sm text-slate-500">
                {alumni.length === 0 ? "No alumni yet. Move people here from Members → Select & edit." : "No alumni match this search."}
              </p>
            )}
            {sections.map(({ title, rows }) => (
              <div key={title}>
                <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 first:rounded-t-xl">
                  <SelectBox slugs={rows.map((a) => a.slug)} selected={selected} onChange={select} label={`Select ${title}`} />
                  <span className="text-sm font-medium">{title}</span>
                  <span className="text-xs text-slate-500">{rows.length}</span>
                </div>
                {rows.map((a) => (
                  <label
                    key={a.slug}
                    className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2.5 last:border-b-0 ${selected.has(a.slug) ? "bg-blue-50/60" : "hover:bg-slate-50"}`}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select ${a.name}`}
                      checked={selected.has(a.slug)}
                      onChange={(e) => select([a.slug], e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                    />
                    <Avatar name={a.name} photo={a.photo} />
                    <span className="min-w-0 flex-1">
                      <a
                        href={editorHref(`/collection/alumni/item/${a.slug}`)}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm font-medium hover:underline"
                      >
                        {a.name}
                      </a>
                      {a.major && <span className="block truncate text-xs text-slate-500">{a.major}</span>}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
