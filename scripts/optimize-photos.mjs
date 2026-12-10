// Generates the small photo variants the site renders from the full-size
// originals in assets/ (which the CMS uploads to and which are never deployed).
// See photo-variants.mjs for the file layout.
//
// Runs before `dev` and `build`, so a photo uploaded through the CMS shows up on
// the next deploy with no manual step. Up-to-date outputs are skipped.
import fs from "node:fs/promises";
import path from "node:path";
import { IMAGE_EXTENSIONS, OUTPUT_ROOT, SOURCE_ROOT, writePhotoVariants } from "./photo-variants.mjs";

const COLLECTIONS = ["members", "mentors"];

async function listImages(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true, recursive: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return entries
    .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
    .map((e) => path.join(e.parentPath, e.name));
}

/**
 * Slugs of members marked "Hide from website", including any later moved to
 * alumni (whose photos also live under assets/members). Their photos must not
 * be published either: the URL is guessable from their name.
 */
async function hiddenMemberSlugs() {
  const hidden = [];
  for (const dir of [path.join("content", "members"), path.join("content", "alumni")]) {
    let files;
    try {
      files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    for (const f of files) {
      const data = JSON.parse(await fs.readFile(path.join(dir, f), "utf8"));
      if (data.isHidden === true) hidden.push(f.slice(0, -".json".length));
    }
  }
  return hidden;
}

const hidden = await hiddenMemberSlugs();
const hiddenFolders = hidden.map((slug) => path.join(SOURCE_ROOT, "members", slug) + path.sep);
// Variants left over from before someone was hidden.
await Promise.all(
  hidden.map((slug) => fs.rm(path.join(OUTPUT_ROOT, "members", slug), { recursive: true, force: true })),
);

const sources = (await Promise.all(COLLECTIONS.map((c) => listImages(path.join(SOURCE_ROOT, c)))))
  .flat()
  .filter((source) => !hiddenFolders.some((folder) => source.startsWith(folder)));
let generated = 0;
const failures = [];
for (const source of sources) {
  try {
    if (await writePhotoVariants(source)) generated++;
  } catch (error) {
    failures.push(`${source}: ${error.message}`);
  }
}

console.log(
  `optimize-photos: ${generated} generated, ${sources.length - generated - failures.length} up to date` +
    (hidden.length > 0 ? `, ${hidden.length} hidden member(s) skipped` : ""),
);
if (failures.length > 0) {
  console.error(`optimize-photos: could not process ${failures.length} photo(s) — re-upload them as PNG or JPG:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
