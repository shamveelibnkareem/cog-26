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

export function formatSyncTimestamp(dateInput: Date | string | number | null | undefined): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";

  const day = String(d.getDate()).padStart(2, "0");
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const formattedHours = String(hours).padStart(2, "0");

  return `${day}-${month}-${year} @ ${formattedHours}:${minutes} ${ampm}`;
}
