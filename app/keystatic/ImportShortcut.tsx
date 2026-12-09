"use client";

import { usePathname } from "next/navigation";
import { EDITOR_STORAGE } from "@/lib/editor";

// Keystatic has no hook for custom actions, so the importers are reached from a
// floating button on the collection lists they add to.
const SHORTCUTS: Record<string, { href: string; label: string }> = {
  "/keystatic/collection/members": { href: "/keystatic-import", label: "Import from Google Form" },
  "/keystatic/collection/mentors": { href: "/keystatic-import/mentors", label: "Import AZ heads" },
  // GitHub mode only: in local mode anyone at the keyboard is the editor.
  ...(EDITOR_STORAGE === "github" ? { "/keystatic": { href: "/keystatic-editors", label: "Manage editors" } } : {}),
};

export default function ImportShortcut() {
  // GitHub mode puts the branch in the path: /keystatic/branch/main/collection/members.
  const pathname = usePathname()
    .replace(/^\/keystatic\/branch\/[^/]+/, "/keystatic")
    .replace(/\/$/, "");
  const shortcut = SHORTCUTS[pathname];
  if (!shortcut) return null;

  return (
    <a
      href={shortcut.href}
      style={{
        position: "fixed",
        right: 24,
        bottom: 24,
        zIndex: 1000,
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "12px 18px",
        borderRadius: 999,
        background: "#2563eb",
        color: "#fff",
        font: "600 14px/1 system-ui, -apple-system, sans-serif",
        textDecoration: "none",
        boxShadow: "0 8px 24px -6px rgba(37, 99, 235, 0.55)",
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" />
      </svg>
      {shortcut.label}
    </a>
  );
}
