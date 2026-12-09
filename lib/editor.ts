// Where the content editor (/keystatic) saves.
//
// "local"  — writes files in this checkout. Only usable under `npm run dev`.
// "github" — signs editors in with GitHub and commits to the repo's default
//            branch (main), which Vercel deploys. Needs the four KEYSTATIC_*
//            variables from .env.example; Keystatic fails the build without them.
//
// GitHub mode is opt-in so that deploying before those variables exist leaves
// the site building normally with the editor switched off. next.config.js
// repeats the availability rule to redirect /keystatic when it is off.
export const EDITOR_STORAGE: "local" | "github" =
  process.env.NEXT_PUBLIC_KEYSTATIC_STORAGE === "github" ? "github" : "local";

export const isEditorAvailable =
  EDITOR_STORAGE === "github" || process.env.NODE_ENV === "development";

/** A link into the editor. In GitHub mode its pages live under /keystatic/branch/<branch>/. */
export function editorHref(path: `/${string}` | "" = ""): string {
  return EDITOR_STORAGE === "github" ? `/keystatic/branch/main${path}` : `/keystatic${path}`;
}

export const EDITOR_REPO = { owner: "usc-akpsi", name: "akpsi_website" } as const;
