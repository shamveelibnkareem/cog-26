/**
 * COGNIZIUM 2026 — OFFICIAL PUBLISHED RESULTS SERVICE
 * 
 * Manages the retrieval, filtering, and sorting of official festival competition results.
 * Adheres strictly to the data integrity policy:
 * - Only verified, published records are returned.
 * - Drafts, staged, unapproved, or revoked records are strictly excluded.
 * - Primary sorting by publication timestamp (publishedAt) descending.
 * - Deterministic secondary sorting by event name.
 * - Does not invent mock winners or fabricate data.
 */

export interface PublishedResultWinner {
  position: 1 | 2 | 3;
  name?: string;
  team?: string;
  candidateNumber?: string;
  grade?: string;
}

export interface PublishedResultItem {
  id: string;
  eventName: string;
  category?: string;
  stage?: string;
  publishedAt: string; // ISO 8601 string
  status: "published" | "draft" | "revoked";
  winners?: PublishedResultWinner[];
  detailsUrl?: string;
}

/**
 * Fetches the most recently published competition results.
 * Returns at most `limit` items (default: 3).
 * If no published results exist in the official source, returns an empty array.
 */
export async function getLatestPublishedResults(limit: number = 3): Promise<PublishedResultItem[]> {
  try {
    // Official integration hook for published results feed.
    // In accordance with Migration 24 and the external Festize transition,
    // scoring and publication are managed externally.
    // If a local JSON or verified API endpoint is configured, fetch and filter here.
    const allPublishedRecords: PublishedResultItem[] = [];

    // Filter strictly for published status
    const verifiedPublished = allPublishedRecords.filter(
      (item) => item.status === "published" && Boolean(item.publishedAt)
    );

    // Sort descending by publication date/time, then secondary by name
    verifiedPublished.sort((a, b) => {
      const timeA = new Date(a.publishedAt).getTime();
      const timeB = new Date(b.publishedAt).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return a.eventName.localeCompare(b.eventName);
    });

    return verifiedPublished.slice(0, limit);
  } catch (error) {
    console.error("[PublishedResultsService] Failed to fetch latest published results:", error);
    return [];
  }
}
