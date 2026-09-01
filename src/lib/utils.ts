import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCandidateNameWithPlace(name: string | undefined | null, place?: string | undefined | null): string {
  if (!name) return "";
  const trimmedName = name.trim();
  if (!place || !place.trim()) return trimmedName;
  const cleanPlace = place.trim().replace(/^\(|\)$/g, "").trim();
  if (!cleanPlace) return trimmedName;
  
  if (trimmedName.toLowerCase().endsWith(cleanPlace.toLowerCase())) {
    return trimmedName;
  }
  return `${trimmedName} ${cleanPlace}`;
}
