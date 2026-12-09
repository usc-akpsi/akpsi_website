"use client";

import { useMemo, useState } from "react";
import type { BulkMember, BulkMembersResponse, MemberAction } from "@/app/api/bulk-edit/members/route";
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

type Status = "all" | "active" | "alumni" | "exec" | "hidden";
type Missing = "any" | "photo" | "bio" | "linkedin" | "major";
type Sort = "oldest" | "newest" | "name" | "major";

const NO_CLASS = "No pledge class";
const SEASONS: Record<string, number> = { spring: 0, summer: 1, fall: 2 };

/** "Spring 2024" → a number that sorts classes by when they pledged; unknown ones last. */
function classRank(pledgeClass?: string): number {
  const match = pledgeClass?.match(/^(spring|summer|fall)\s+(\d{4})$/i);
  return match ? Number(match[2]) * 3 + SEASONS[match[1].toLowerCase()] : Number.POSITIVE_INFINITY;
}

const missingChecks: Record<Exclude<Missing, "any">, (m: BulkMember) => boolean> = {
  photo: (m) => !m.photo,
  bio: (m) => !m.hasBio,
  linkedin: (m) => !m.hasLinkedin,
  major: (m) => !m.major,
};

function missingInfo(member: BulkMember): string[] {
  return (Object.keys(missingChecks) as (keyof typeof missingChecks)[])
    .filter((key) => missingChecks[key](member))
    .map((key) => (key === "bio" ? "bio" : key === "linkedin" ? "LinkedIn" : key));
}

export default function BulkMembers() {
  const { data, error, busy, run } = useBulkApi<BulkMembersResponse>("/api/bulk-edit/members");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [pledgeClass, setPledgeClass] = useState("all");
  const [status, setStatus] = useState<Status>("all");
  const [missing, setMissing] = useState<Missing>("any");
  const [sort, setSort] = useState<Sort>("oldest");
  const [newClass, setNewClass] = useState("");

  const members = useMemo(() => data?.members ?? [], [data]);
  const classes = useMemo(
    () =>
      [...new Set(members.map((m) => m.pledgeClass ?? NO_CLASS))].sort(
        (a, b) => classRank(a) - classRank(b) || a.localeCompare(b),
      ),
    [members],
  );

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = members.filter(
      (m) =>
        words.every((w) => `${m.name} ${m.major ?? ""} ${m.role ?? ""}`.toLowerCase().includes(w)) &&
        (pledgeClass === "all" || (m.pledgeClass ?? NO_CLASS) === pledgeClass) &&
        (status === "all" ||
          (status === "alumni"
            ? m.isAlumni
            : status === "active"
              ? !m.isAlumni
              : status === "hidden"
                ? m.isHidden
                : m.isExec)) &&
        (missing === "any" || missingChecks[missing](m)),
    );
    const byName = (a: BulkMember, b: BulkMember) => a.name.localeCompare(b.name);
    const direction = sort === "newest" ? -1 : 1;
    return list.sort((a, b) => {
      if (sort === "name") return byName(a, b);
      if (sort === "major") return (a.major ?? "~").localeCompare(b.major ?? "~") || byName(a, b);
      const ra = classRank(a.pledgeClass);
      const rb = classRank(b.pledgeClass);
      // Members without a class stay at the end either way.
      if (ra !== rb) return !Number.isFinite(ra) ? 1 : !Number.isFinite(rb) ? -1 : (ra - rb) * direction;
      return byName(a, b);
    });
  }, [members, query, pledgeClass, status, missing, sort]);

  const sections = useMemo(() => {
    if (sort !== "oldest" && sort !== "newest") return [{ title: null, rows: shown }];
    const groups = new Map<string, BulkMember[]>();
    for (const m of shown) {
      const key = m.pledgeClass ?? NO_CLASS;
      groups.set(key, [...(groups.get(key) ?? []), m]);
    }
    return [...groups].map(([title, rows]) => ({ title, rows }));
  }, [shown, sort]);

  // Selections can outlive a filter change; act only on members still on the site.
  const chosen = members.filter((m) => selected.has(m.slug));
  const select = (slugs: string[], checked: boolean) => setSelected((s) => toggled(s, slugs, checked));

  async function act(body: { action: MemberAction["action"]; pledgeClass?: string }, question: string) {
    const names = nameList(chosen.map((m) => m.name));
    const saved = await run({ ...body, slugs: chosen.map((m) => m.slug) }, `${question}\n\n${names}`);
    if (saved) {
      setSelected(new Set());
      setNewClass("");
    }
  }

  function confirmDelete() {
    const mentors = chosen.filter((m) => m.isMentor).map((m) => m.name);
    const exec = chosen.filter((m) => m.isExec).map((m) => m.name);
    const notes = [
      exec.length ? `On the exec board: ${nameList(exec)}.` : "",
      mentors.length ? `Also AZ mentors (their AZ entries stay): ${nameList(mentors)}.` : "",
    ].filter(Boolean);
    const count = chosen.length;
    act(
      { action: "delete" },
      `Delete ${count} member${count === 1 ? "" : "s"}? Their profiles and photos are removed from the site.${notes.length ? `\n\n${notes.join("\n")}` : ""}`,
    );
  }

  const count = chosen.length;
  const them = count === 1 ? chosen[0]?.name : `${count} members`;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <PageHeader
        title="Members"
        intro="Select people to change several at once. Each change is saved as one update to the site."
        backPath="/collection/members"
      />
      <Messages error={error} saved={data} />
      {!data && !error && <p className="text-sm text-slate-500">Loading…</p>}

      {data && (
        <>
          <section className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 grow min-w-48">
              Search
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, major or role" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Pledge class
              <select value={pledgeClass} onChange={(e) => setPledgeClass(e.target.value)} className={inputClass}>
                <option value="all">All classes</option>
                {classes.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className={inputClass}>
                <option value="all">Everyone</option>
                <option value="active">Active</option>
                <option value="alumni">Alumni</option>
                <option value="exec">Exec board</option>
                <option value="hidden">Hidden from website</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Needs info
              <select value={missing} onChange={(e) => setMissing(e.target.value as Missing)} className={inputClass}>
                <option value="any">—</option>
                <option value="photo">No photo</option>
                <option value="bio">No bio</option>
                <option value="linkedin">No LinkedIn</option>
                <option value="major">No major</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={inputClass}>
                <option value="oldest">Pledge class, oldest first</option>
                <option value="newest">Pledge class, newest first</option>
                <option value="name">Name</option>
                <option value="major">Major</option>
              </select>
            </label>
          </section>

          <section className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
            <SelectBox
              slugs={shown.map((m) => m.slug)}
              selected={selected}
              onChange={select}
              label="Select everyone shown"
            />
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
                <button type="button" disabled={busy} className={buttonClass} onClick={() => act({ action: "alumni" }, `Mark ${them} as alumni?`)}>
                  Mark as alumni
                </button>
                <button type="button" disabled={busy} className={buttonClass} onClick={() => act({ action: "active" }, `Mark ${them} as active?`)}>
                  Mark as active
                </button>
                <form
                  className="flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act({ action: "pledge-class", pledgeClass: newClass }, `Move ${them} to the ${newClass.trim()} pledge class?`);
                  }}
                >
                  <input
                    value={newClass}
                    onChange={(e) => setNewClass(e.target.value)}
                    placeholder="e.g. Fall 2025"
                    list="pledge-classes"
                    aria-label="New pledge class"
                    className={`${inputClass} w-32 py-1.5`}
                  />
                  <datalist id="pledge-classes">
                    {classes.filter((c) => c !== NO_CLASS).map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  <button type="submit" disabled={busy || !newClass.trim()} className={buttonClass}>
                    Set pledge class
                  </button>
                </form>
                {chosen.some((m) => !m.isHidden) && (
                  <button
                    type="button"
                    disabled={busy}
                    className={buttonClass}
                    onClick={() =>
                      act(
                        { action: "hide" },
                        `Hide ${them} from the website? They stay in the editor but are left off every page, exec board included.`,
                      )
                    }
                  >
                    Hide from website
                  </button>
                )}
                {chosen.some((m) => m.isHidden) && (
                  <button type="button" disabled={busy} className={buttonClass} onClick={() => act({ action: "show" }, `Show ${them} on the website again?`)}>
                    Show on website
                  </button>
                )}
                {chosen.some((m) => m.isExec) && (
                  <button
                    type="button"
                    disabled={busy}
                    className={buttonClass}
                    onClick={() =>
                      act({ action: "leave-exec" }, `Remove ${them} from the exec board? Their exec role and board order are cleared.`)
                    }
                  >
                    Remove from exec board
                  </button>
                )}
                <button type="button" disabled={busy} className={dangerButtonClass} onClick={confirmDelete}>
                  Delete
                </button>
                {busy && <span className="text-sm text-slate-500">Saving…</span>}
              </>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            {shown.length === 0 && <p className="px-6 py-8 text-center text-sm text-slate-500">No members match these filters.</p>}
            {sections.map(({ title, rows }) => (
              <div key={title ?? "all"}>
                {title && (
                  <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 first:rounded-t-xl">
                    <SelectBox slugs={rows.map((m) => m.slug)} selected={selected} onChange={select} label={`Select ${title}`} />
                    <span className="text-sm font-medium">{title}</span>
                    <span className="text-xs text-slate-500">{rows.length}</span>
                  </div>
                )}
                {rows.map((m) => (
                  <MemberRow key={m.slug} member={m} checked={selected.has(m.slug)} onCheck={(c) => select([m.slug], c)} />
                ))}
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}

function MemberRow({ member, checked, onCheck }: { member: BulkMember; checked: boolean; onCheck: (checked: boolean) => void }) {
  const missing = missingInfo(member);
  return (
    <label className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2.5 last:border-b-0 ${checked ? "bg-blue-50/60" : "hover:bg-slate-50"}`}>
      <input type="checkbox" aria-label={`Select ${member.name}`} checked={checked} onChange={(e) => onCheck(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-blue-600" />
      <Avatar name={member.name} photo={member.photo} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <a
            href={editorHref(`/collection/members/item/${member.slug}`)}
            onClick={(e) => e.stopPropagation()}
            className="text-sm font-medium hover:underline"
          >
            {member.name}
          </a>
          {member.isHidden && <Badge>Hidden from website</Badge>}
          {member.isAlumni && <Badge tone="amber">Alumni</Badge>}
          {member.isExec && <Badge tone="blue">{member.role ?? "Exec board"}</Badge>}
          {member.isMentor && <Badge>AZ mentor</Badge>}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {[member.major, member.pledgeClass].filter(Boolean).join(" · ")}
          {missing.length > 0 && <span className="text-slate-400"> · no {missing.join(", ")}</span>}
        </span>
      </span>
    </label>
  );
}
