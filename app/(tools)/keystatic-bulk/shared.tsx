"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { editorHref } from "@/lib/editor";
import { photoVariants } from "@/lib/utils";

export interface ApiError {
  message: string;
  needsSignIn: boolean;
}

interface Saved {
  done?: string;
  commitUrl?: string;
}

/** Loads a bulk edit API and runs its actions, keeping the latest list, message and error. */
export function useBulkApi<T extends Saved>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(body?: object): Promise<T> {
    let response: Response;
    try {
      response = await fetch(
        url,
        body
          ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : { cache: "no-store" },
      );
    } catch {
      throw { message: "Couldn't reach the server. Check your connection.", needsSignIn: false } satisfies ApiError;
    }
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      throw {
        message: json?.error ?? `The server answered ${response.status}.`,
        needsSignIn: response.status === 401,
      } satisfies ApiError;
    }
    return json as T;
  }

  useEffect(() => {
    call().then(setData, setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once
  }, [url]);

  /** Runs one action after the person confirms it; true when it saved. */
  async function run(body: object, confirmText: string): Promise<boolean> {
    if (!window.confirm(confirmText)) return false;
    setBusy(true);
    setError(null);
    try {
      setData(await call(body));
      return true;
    } catch (e) {
      setError(e as ApiError);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { data, error, busy, run };
}

export function PageHeader({ title, intro, backPath }: { title: string; intro: string; backPath: `/${string}` }) {
  return (
    <header className="flex items-start justify-between gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-slate-600">{intro}</p>
      </div>
      <a href={editorHref(backPath)} className="text-sm text-blue-700 hover:underline whitespace-nowrap">
        ← Back to editor
      </a>
    </header>
  );
}

export function Messages({ error, saved }: { error: ApiError | null; saved: Saved | null }) {
  return (
    <>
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
      {saved?.done && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {saved.done}{" "}
          {saved.commitUrl && (
            <a href={saved.commitUrl} target="_blank" rel="noopener noreferrer" className="underline">
              View the change
            </a>
          )}
        </p>
      )}
    </>
  );
}

/** A checkbox that shows a dash when only some of `slugs` are selected. */
export function SelectBox({
  slugs,
  selected,
  onChange,
  label,
}: {
  slugs: string[];
  selected: Set<string>;
  onChange: (slugs: string[], checked: boolean) => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const count = slugs.filter((s) => selected.has(s)).length;
  const all = slugs.length > 0 && count === slugs.length;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = count > 0 && !all;
  }, [count, all]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={all}
      disabled={slugs.length === 0}
      onChange={(e) => onChange(slugs, e.target.checked)}
      className="h-4 w-4 rounded border-slate-300 accent-blue-600"
    />
  );
}

/** Adds or removes slugs from a selection set. */
export function toggled(selected: Set<string>, slugs: string[], checked: boolean): Set<string> {
  const next = new Set(selected);
  for (const slug of slugs) {
    if (checked) next.add(slug);
    else next.delete(slug);
  }
  return next;
}

export function Avatar({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  if (!photo || failed) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-medium text-slate-600">
        {initials}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small thumbnail of a generated variant
    <img src={photoVariants(photo).webp} alt="" onError={() => setFailed(true)} className="h-8 w-8 shrink-0 rounded-full object-cover" />
  );
}

export function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "amber" | "blue" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    amber: "bg-amber-50 text-amber-800",
    blue: "bg-blue-50 text-blue-700",
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
}

/** "Ana, Ben and 3 more" for confirmation prompts. */
export function nameList(names: string[], max = 8): string {
  if (names.length <= max) return names.join(", ");
  return `${names.slice(0, max).join(", ")} and ${names.length - max} more`;
}

export const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
export const buttonClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-40";
export const dangerButtonClass =
  "rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40";
