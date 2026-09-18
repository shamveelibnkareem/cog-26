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

export function extractChestNumberFromQr(decodedText: string): string {
  if (!decodedText) return "";
  let text = decodedText.trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1).trim();
  }

  // JSON payload check
  if (text.startsWith("{") && text.endsWith("}")) {
    try {
      const parsed = JSON.parse(text);
      if (parsed.chest_number) return String(parsed.chest_number).trim();
      if (parsed.chestNumber) return String(parsed.chestNumber).trim();
      if (parsed.id) return String(parsed.id).trim();
    } catch (_) {}
  }

  // URL query or pathname check
  if (text.includes("://") || text.includes("/") || text.includes("?")) {
    try {
      const url = new URL(text);
      const param =
        url.searchParams.get("chest") ||
        url.searchParams.get("chest_number") ||
        url.searchParams.get("chestNumber") ||
        url.searchParams.get("id") ||
        url.searchParams.get("code");
      if (param) return param.trim();
      const segments = url.pathname.split("/").filter(Boolean);
      if (segments.length > 0) return segments[segments.length - 1].trim();
    } catch (_) {
      const segments = text.split("/").filter(Boolean);
      if (segments.length > 0) {
        const last = segments[segments.length - 1];
        if (last.includes("?")) return last.split("?")[0].trim();
        return last.trim();
      }
    }
  }

  return text;
}
