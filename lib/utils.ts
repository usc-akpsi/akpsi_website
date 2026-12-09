import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Source member photos are multi-MB PNGs; scripts/optimize-member-images.sh
// generates 400px versions keyed by filename. Always render those.
export function getMemberKey(photoPath: string): string {
  const filename = photoPath.split("/").pop() || ""
  return filename.replace(/\.(png|jpg|jpeg|webp)$/i, "")
}

export function optimizedMemberPhoto(photoPath: string): string {
  return `/images/members/optimized/webp/${getMemberKey(photoPath)}.webp`
}
