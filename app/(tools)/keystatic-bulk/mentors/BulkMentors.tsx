"use client";

import { useMemo, useState } from "react";
import type { BulkMentor, BulkMentorsResponse, MentorAction } from "@/app/api/bulk-edit/mentors/route";
import { editorHref } from "@/lib/editor";
import {
  Avatar,
  Badge,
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

type Missing = "any" | "photo" | "bio" | "linkedin";
const NO_GROUP = "none";

const missingChecks: Record<Exclude<Missing, "any">, (m: BulkMentor) => boolean> = {
  photo: (m) => !m.photo,
  bio: (m) => !m.hasBio,
  linkedin: (m) => !m.hasLinkedin,
};

export default function BulkMentors() {
  const { data, error, busy, run } = useBulkApi<BulkMentorsResponse>("/api/bulk-edit/mentors");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [missing, setMissing] = useState<Missing>("any");
  const [targetGroup, setTargetGroup] = useState("");

  const mentors = useMemo(() => data?.mentors ?? [], [data]);
  const groups = useMemo(() => data?.groups ?? [], [data]);
  const groupLabel = (id: string) => groups.find((g) => g.id === id)?.label ?? id;

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return mentors
      .filter(
        (m) =>
          words.every((w) => m.name.toLowerCase().includes(w)) &&
          (groupFilter === "all" ||
            (groupFilter === NO_GROUP ? m.groups.length === 0 : m.groups.includes(groupFilter))) &&
          (missing === "any" || missingChecks[missing](m)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [mentors, query, groupFilter, missing]);

  const chosen = mentors.filter((m) => selected.has(m.slug));
  const count = chosen.length;
  const them = count === 1 ? chosen[0]?.name : `${count} mentors`;
  const select = (slugs: string[], checked: boolean) => setSelected((s) => toggled(s, slugs, checked));

  async function act(body: { action: MentorAction["action"]; group?: string }, question: string) {
    const saved = await run(
      { ...body, slugs: chosen.map((m) => m.slug) },
      `${question}\n\n${nameList(chosen.map((m) => m.name))}`,
    );
    if (saved) setSelected(new Set());
  }

  const unassigned = mentors.filter((m) => m.groups.length === 0).length;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <PageHeader
        title="AZ Mentors"
        intro="Select mentors to add them to an AZ group, take them out of one, or delete them. Each change is saved as one update to the site."
        backPath="/collection/mentors"
      />
      <Messages error={error} saved={data} />
      {!data && !error && <p className="text-sm text-slate-500">Loading…</p>}

      {data && (
        <>
          {unassigned > 0 && groupFilter !== NO_GROUP && (
            <p className="text-sm text-slate-600">
              {unassigned} mentor{unassigned === 1 ? " isn't" : "s aren't"} in any AZ group, so they don&apos;t show on the site.{" "}
              <button type="button" onClick={() => setGroupFilter(NO_GROUP)} className="text-blue-700 hover:underline">
                Show them
              </button>
            </p>
          )}

          <section className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 grow min-w-48">
              Search
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              AZ group
              <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={inputClass}>
                <option value="all">All groups</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                    {g.hidden ? " (hidden)" : ""}
                  </option>
                ))}
                <option value={NO_GROUP}>Not in any group</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Needs info
              <select value={missing} onChange={(e) => setMissing(e.target.value as Missing)} className={inputClass}>
                <option value="any">—</option>
                <option value="photo">No photo</option>
                <option value="bio">No bio</option>
                <option value="linkedin">No LinkedIn</option>
              </select>
            </label>
          </section>

          <section className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
            <SelectBox slugs={shown.map((m) => m.slug)} selected={selected} onChange={select} label="Select everyone shown" />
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
                <select
                  value={targetGroup}
                  onChange={(e) => setTargetGroup(e.target.value)}
                  aria-label="AZ group"
                  className={`${inputClass} py-1.5`}
                >
                  <option value="">Choose a group…</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                      {g.hidden ? " (hidden)" : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || !targetGroup}
                  className={buttonClass}
                  onClick={() =>
                    act({ action: "add-to-group", group: targetGroup }, `Add ${them} to ${groupLabel(targetGroup)}? New mentors go at the end of its list.`)
                  }
                >
                  Add to group
                </button>
                <button
                  type="button"
                  disabled={busy || !targetGroup}
                  className={buttonClass}
                  onClick={() => act({ action: "remove-from-group", group: targetGroup }, `Remove ${them} from ${groupLabel(targetGroup)}?`)}
                >
                  Remove from group
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={dangerButtonClass}
                  onClick={() =>
                    act(
                      { action: "delete" },
                      `Delete ${them}? They're removed from every AZ group, and their mentor photos are deleted. Their member profiles stay.`,
                    )
                  }
                >
                  Delete
                </button>
                {busy && <span className="text-sm text-slate-500">Saving…</span>}
              </>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            {shown.length === 0 && <p className="px-6 py-8 text-center text-sm text-slate-500">No mentors match these filters.</p>}
            {shown.map((m) => {
              const checked = selected.has(m.slug);
              const missingInfo = (Object.keys(missingChecks) as (keyof typeof missingChecks)[]).filter((k) => missingChecks[k](m));
              return (
                <label
                  key={m.slug}
                  className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2.5 last:border-b-0 ${checked ? "bg-blue-50/60" : "hover:bg-slate-50"}`}
                >
                  <input
                    type="checkbox"
                    aria-label={`Select ${m.name}`}
                    checked={checked}
                    onChange={(e) => select([m.slug], e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                  />
                  <Avatar name={m.name} photo={m.photo} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <a href={editorHref(`/collection/mentors/item/${m.slug}`)} className="text-sm font-medium hover:underline">
                        {m.name}
                      </a>
                      {m.groups.length === 0 ? (
                        <Badge tone="amber">Not in any group</Badge>
                      ) : (
                        m.groups.map((g) => (
                          <Badge key={g} tone="blue">
                            {groupLabel(g)}
                          </Badge>
                        ))
                      )}
                    </span>
                    {missingInfo.length > 0 && (
                      <span className="block text-xs text-slate-400">
                        no {missingInfo.map((k) => (k === "linkedin" ? "LinkedIn" : k)).join(", ")}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
