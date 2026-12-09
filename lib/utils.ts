import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Photos in content/ point at full-size originals under assets/ (e.g.
// "/images/members/<slug>/photo.png"); scripts/optimize-photos.mjs generates
// small variants at the mirrored path under /images/optimized. Always render those.
const MEMBER_PHOTO_PLACEHOLDER = "/images/member-placeholder.svg"

export function photoVariants(photoPath: string | undefined) {
  if (!photoPath) {
    const src = MEMBER_PHOTO_PLACEHOLDER
    return { webp: src, jpg: src, blur: src }
  }
  const base = `/images/optimized${photoPath.replace(/^\/images/, "").replace(/\.[^./]+$/, "")}`
  return { webp: `${base}.webp`, jpg: `${base}.jpg`, blur: `${base}.blur.jpg` }
}

export function optimizedMemberPhoto(photoPath: string | undefined): string {
  return photoVariants(photoPath).webp
}
