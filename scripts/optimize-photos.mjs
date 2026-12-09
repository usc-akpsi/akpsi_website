// Generates the small photo variants the site renders from the full-size
// originals in assets/ (which the CMS uploads to and which are never deployed).
//
//   assets/members/<slug>/photo.png
//     -> public/images/optimized/members/<slug>/photo.webp   (400px)
//     -> public/images/optimized/members/<slug>/photo.jpg    (400px fallback)
//     -> public/images/optimized/members/<slug>/photo.blur.jpg (20px placeholder)
//
// Runs before `dev` and `build`, so a photo uploaded through the CMS shows up on
// the next deploy with no manual step. Up-to-date outputs are skipped.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE_ROOT = "assets";
const OUTPUT_ROOT = "public/images/optimized";
const COLLECTIONS = ["members", "mentors"];
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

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

async function isUpToDate(source, outputs) {
  const sourceTime = (await fs.stat(source)).mtimeMs;
  try {
    const times = await Promise.all(outputs.map(async (o) => (await fs.stat(o)).mtimeMs));
    return times.every((t) => t >= sourceTime);
  } catch {
    return false;
  }
}

async function optimize(source) {
  const relative = path.relative(SOURCE_ROOT, source);
  const base = path.join(OUTPUT_ROOT, relative.slice(0, -path.extname(relative).length));
  const outputs = { webp: `${base}.webp`, jpg: `${base}.jpg`, blur: `${base}.blur.jpg` };
  if (await isUpToDate(source, Object.values(outputs))) return false;

  await fs.mkdir(path.dirname(base), { recursive: true });
  // rotate() applies EXIF orientation before metadata is stripped.
  const resized = sharp(source).rotate().resize(400, 400, { fit: "inside", withoutEnlargement: true });
  await Promise.all([
    resized.clone().webp({ quality: 75 }).toFile(outputs.webp),
    resized.clone().jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(outputs.jpg),
    sharp(source).rotate().resize(20, 20, { fit: "inside" }).blur(2).jpeg({ quality: 20 }).toFile(outputs.blur),
  ]);
  return true;
}

const sources = (await Promise.all(COLLECTIONS.map((c) => listImages(path.join(SOURCE_ROOT, c))))).flat();
let generated = 0;
const failures = [];
for (const source of sources) {
  try {
    if (await optimize(source)) generated++;
  } catch (error) {
    failures.push(`${source}: ${error.message}`);
  }
}

console.log(`optimize-photos: ${generated} generated, ${sources.length - generated - failures.length} up to date`);
if (failures.length > 0) {
  console.error(`optimize-photos: could not process ${failures.length} photo(s) — re-upload them as PNG or JPG:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
