"use client";

import { usePathname } from "next/navigation";

// Keystatic has no hook for custom actions, so the bulk editors and importers
// are reached from floating buttons on the collection lists they work on.
const SHORTCUTS: Record<string, Shortcut[]> = {
  "/keystatic/collection/members": [
    { href: "/keystatic-bulk/members", label: "Select & edit", icon: "select" },
    { href: "/keystatic-import", label: "Import from Google Form", icon: "import" },
  ],
  "/keystatic/collection/alumni": [{ href: "/keystatic-bulk/alumni", label: "Select & edit", icon: "select" }],
  "/keystatic/collection/mentors": [
    { href: "/keystatic-bulk/mentors", label: "Select & edit", icon: "select" },
    { href: "/keystatic-import/mentors", label: "Import AZ heads", icon: "import" },
  ],
};

interface Shortcut {
  href: string;
  label: string;
  icon: "select" | "import";
}

const ICONS = {
  select: "M9 11l3 3 8-8M20 12v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1h11",
  import: "M12 4v12m0 0l-4-4m4 4l4-4M4 20h16",
};

export default function ImportShortcut() {
  // GitHub mode puts the branch in the path: /keystatic/branch/main/collection/members.
  const pathname = usePathname()
    .replace(/^\/keystatic\/branch\/[^/]+/, "/keystatic")
    .replace(/\/$/, "");
  const shortcuts = SHORTCUTS[pathname];
  if (!shortcuts) return null;

  return (
    <div style={{ position: "fixed", right: 24, bottom: 24, zIndex: 1000, display: "flex", gap: 10 }}>
      {shortcuts.map((shortcut, i) => {
        const primary = i === shortcuts.length - 1;
        return (
          <a
            key={shortcut.href}
            href={shortcut.href}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 18px",
              borderRadius: 999,
              background: primary ? "#2563eb" : "#fff",
              color: primary ? "#fff" : "#1e3a8a",
              border: primary ? "none" : "1px solid #bfdbfe",
              font: "600 14px/1 system-ui, -apple-system, sans-serif",
              textDecoration: "none",
              boxShadow: primary ? "0 8px 24px -6px rgba(37, 99, 235, 0.55)" : "0 8px 24px -10px rgba(15, 23, 42, 0.35)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[shortcut.icon]} />
            </svg>
            {shortcut.label}
          </a>
        );
      })}
    </div>
  );
}
