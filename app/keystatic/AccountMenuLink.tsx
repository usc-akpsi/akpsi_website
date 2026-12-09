"use client";

import { useEffect } from "react";
import { EDITOR_STORAGE } from "@/lib/editor";

// Keystatic's account menu (avatar → "Log out") has no way to add items, so
// when it opens, a "Manage editors" item is inserted above Log out. It is a
// copy of the Log out item, so it matches its look. Only the repo admin sees it.
const LOGOUT_SELECTOR = 'a[href$="/api/keystatic/github/logout"]';
const MARKER = "data-manage-editors";
const USERS_ICON =
  '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>';

function replaceLabel(item: HTMLElement, from: string, to: string) {
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim() === from) {
      node.textContent = to;
      return;
    }
  }
  item.append(to);
}

function addItem(logout: HTMLAnchorElement) {
  if (logout.parentElement?.querySelector(`[${MARKER}]`)) return;
  const item = logout.cloneNode(true) as HTMLAnchorElement;
  item.setAttribute(MARKER, "");
  item.href = "/keystatic-editors";
  // Keystatic's ids belong to the original; the copy is a plain link.
  for (const el of [item, ...item.querySelectorAll<HTMLElement>("[id]")]) el.removeAttribute("id");
  for (const name of ["data-key", "aria-labelledby", "aria-describedby", "data-hovered", "data-focused"]) {
    item.removeAttribute(name);
  }
  item.tabIndex = -1;
  replaceLabel(item, "Log out", "Manage editors");
  const icon = item.querySelector("svg");
  if (icon) icon.innerHTML = USERS_ICON;
  logout.before(item);
}

export default function AccountMenuLink() {
  useEffect(() => {
    if (EDITOR_STORAGE !== "github") return;
    let observer: MutationObserver | undefined;
    let cancelled = false;

    fetch("/api/editors?check=1", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { isAdmin: false }))
      .then(({ isAdmin }: { isAdmin?: boolean }) => {
        if (cancelled || !isAdmin) return;
        // The menu is mounted each time it opens, so watch for it.
        observer = new MutationObserver(() => {
          const logout = document.querySelector<HTMLAnchorElement>(LOGOUT_SELECTOR);
          if (logout) addItem(logout);
        });
        observer.observe(document.body, { childList: true, subtree: true });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  return (
    <style>{`a[${MARKER}]:hover, a[${MARKER}]:focus-visible { background-color: color-mix(in srgb, currentColor 8%, transparent); }`}</style>
  );
}
