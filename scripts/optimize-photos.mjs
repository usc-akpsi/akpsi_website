// Generates the small photo variants the site renders from the full-size
// originals in assets/ (which the CMS uploads to and which are never deployed).
// See photo-variants.mjs for the file layout.
//
// Runs before `dev` and `build`, so a photo uploaded through the CMS shows up on
// the next deploy with no manual step. Up-to-date outputs are skipped.
import fs from "node:fs/promises";
import path from "node:path";
import { IMAGE_EXTENSIONS, SOURCE_ROOT, writePhotoVariants } from "./photo-variants.mjs";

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

const sources = (await Promise.all(COLLECTIONS.map((c) => listImages(path.join(SOURCE_ROOT, c))))).flat();
let generated = 0;
const failures = [];
for (const source of sources) {
  try {
    if (await writePhotoVariants(source)) generated++;
  } catch (error) {
    failures.push(`${source}: ${error.message}`);
  }
}

console.log(`optimize-photos: ${generated} generated, ${sources.length - generated - failures.length} up to date`);
if (failures.length > 0) {
  console.error(`optimize-photos: could not process ${failures.length} photo(s) — re-upload them as PNG or JPG:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
