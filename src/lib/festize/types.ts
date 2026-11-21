/**
 * COGNIZIUM 2026 — FESTIZE API INTEGRATION TYPES
 * Authoritative models corresponding strictly to the Festize API v1 specification.
 */

export interface FestizeWinner {
  place: number;
  memberName: string;
  teamName: string;
}

export interface FestizeResultItem {
  programId: string;
  programName: string;
  categoryName: string;
  categoryId?: string;
  resultNumber: number;
  winners: FestizeWinner[];
}

/**
 * Authoritative Festize category ID mappings verified against the live Festize API.
 */
export const OFFICIAL_FESTIZE_CATEGORY_IDS: Record<string, string> = {
  "D Zone": "77dssmx67w6x5wp",
  "General": "j6otewg91x9d2vi",
  "Hi Zone": "vbge95pzouffbmz",
  "Hi Zone Campus": "oj8nxy6ylmnlitd",
  "P Zone": "7fw4n8hbyxk340m",
};

export interface FestizeResultsResponse {
  items: FestizeResultItem[];
  nextCursor?: string | null;
  generatedAt?: string;
}

export interface FestizeCategoryItem {
  id: string;
  name: string;
}

export interface FestizeCategoriesResponse {
  items: FestizeCategoryItem[];
}

export interface FestizeTeamScoreItem {
  teamId: string;
  teamName: string;
  score: number;
  resultsNumber: number;
}

export interface FestizeTeamScoresResponse {
  items: FestizeTeamScoreItem[];
}

export interface FestizeScheduleItem {
  id: string;
  kind?: string;
  name: string;
  category?: {
    id: string;
    name: string;
  };
  stage?: {
    id: string;
    name: string;
  };
  scope?: string;
  startTime: string; // Format: "2026-11-20 08:30:00.000Z" (space instead of T)
  duration: number; // in minutes
  people?: unknown[];
}

export interface FestizeScheduleResponse {
  items: FestizeScheduleItem[];
}

export interface FestizeGalleryItem {
  url: string; // Public relative URL e.g. "/api/public/fests/.../page-assets/..."
  alt?: string;
}

export interface FestizeGalleryResponse {
  items: FestizeGalleryItem[];
}

export interface FestizeParticipantSchedule {
  startTime: string;
  duration: number;
  stage?: {
    id: string;
    name: string;
  };
}

export interface FestizeParticipantResult {
  place?: number;
  finalMark?: number;
  grade?: string;
  resultNumber?: number;
}

export interface FestizeParticipantProgram {
  id: string;
  name: string;
  category?: {
    id: string;
    name: string;
  };
  isGroupProgram?: boolean;
  schedule?: FestizeParticipantSchedule | null;
  result?: FestizeParticipantResult | null;
}

export interface FestizeParticipantStats {
  assignedPrograms: number;
  publishedResults: number;
  individualPoints: number;
  firstPlaces: number;
  podiumPlaces: number;
}

export interface FestizeParticipant {
  chestNumber: string;
  name: string;
  team?: {
    id: string;
    name: string;
  };
  category?: {
    id: string;
    name: string;
  };
  programs: FestizeParticipantProgram[];
  stats: FestizeParticipantStats;
}

export interface FestizePosterUrlResponse {
  url: string;
  version?: string;
  templateId?: string;
}

export interface FestizePosterTemplate {
  id: string;
  name: string;
}

export interface FestizePosterTemplatesResponse {
  items: FestizePosterTemplate[];
}

/**
 * Persistent cache snapshot schema as defined by the specification.
 */
export interface CacheSnapshot<T> {
  datasetId: string;
  payload: T;
  lastSyncTime: string;
  upstreamFreshness?: string;
  schemaVersion: number;
  validationStatus: "valid" | "stale" | "unvalidated";
}

/**
 * Standard client API response envelope.
 */
export interface FestizeApiResponse<T> {
  success: boolean;
  data: T | null;
  isStale: boolean;
  lastSyncTime?: string;
  error?: string;
  status?: number;
}
