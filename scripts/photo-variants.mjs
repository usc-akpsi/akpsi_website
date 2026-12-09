// Shared by scripts/optimize-photos.mjs (before dev/build) and the importers
// (right after they save a photo locally), so both produce identical files.
//
//   assets/members/<slug>/photo.png
//     -> public/images/optimized/members/<slug>/photo.webp     (400px)
//     -> public/images/optimized/members/<slug>/photo.jpg      (400px fallback)
//     -> public/images/optimized/members/<slug>/photo.blur.jpg (20px placeholder)
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const SOURCE_ROOT = "assets";
export const OUTPUT_ROOT = "public/images/optimized";
export const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

async function isUpToDate(source, outputs) {
  const sourceTime = (await fs.stat(source)).mtimeMs;
  try {
    const times = await Promise.all(outputs.map(async (o) => (await fs.stat(o)).mtimeMs));
    return times.every((t) => t >= sourceTime);
  } catch {
    return false;
  }
}

/**
 * Writes the variants for one original under assets/, relative to `root`.
 * Returns false when they were already up to date.
 * @param {string} source path like "assets/members/jane-doe/photo.jpg"
 * @param {{ root?: string }} [options]
 * @returns {Promise<boolean>}
 */
export async function writePhotoVariants(source, { root = process.cwd() } = {}) {
  const relative = path.relative(SOURCE_ROOT, source);
  const base = path.join(root, OUTPUT_ROOT, relative.slice(0, -path.extname(relative).length));
  const sourcePath = path.join(root, source);
  const outputs = { webp: `${base}.webp`, jpg: `${base}.jpg`, blur: `${base}.blur.jpg` };
  if (await isUpToDate(sourcePath, Object.values(outputs))) return false;

  await fs.mkdir(path.dirname(base), { recursive: true });
  // rotate() applies EXIF orientation before metadata is stripped.
  const resized = sharp(sourcePath).rotate().resize(400, 400, { fit: "inside", withoutEnlargement: true });
  await Promise.all([
    resized.clone().webp({ quality: 75 }).toFile(outputs.webp),
    resized.clone().jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(outputs.jpg),
    sharp(sourcePath).rotate().resize(20, 20, { fit: "inside" }).blur(2).jpeg({ quality: 20 }).toFile(outputs.blur),
  ]);
  return true;
}
