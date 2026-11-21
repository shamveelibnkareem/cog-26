/**
 * COGNIZIUM 2026 — FESTIZE API CLIENT
 * 
 * Centralized, typed, server-side integration layer for Festize live fest data.
 * Adheres strictly to the official API specification:
 * - Authoritative Base URL: https://api.festize.com/api/v1/fests/cfxp46bzgklw7rd
 * - Uses process.env.FESTIZE_API_KEY exclusively on the server.
 * - Persistent caching from first successful fetch.
 * - Handles 404, 429, 503, timeouts, and pagination seamlessly.
 * - Strictly prevents open proxy / SSRF vulnerabilities.
 */

import {
  FestizeResultsResponse,
  FestizeCategoriesResponse,
  FestizeTeamScoresResponse,
  FestizeScheduleResponse,
  FestizeGalleryResponse,
  FestizeParticipant,
  FestizePosterUrlResponse,
  FestizePosterTemplate,
  FestizePosterTemplatesResponse,
  FestizeApiResponse,
  FestizeResultItem,
  OFFICIAL_FESTIZE_CATEGORY_IDS,
} from "./types";
import { getCacheSnapshot, saveCacheSnapshot } from "./cache";

const FEST_ID = "cfxp46bzgklw7rd";
const FESTIZE_BASE_URL = `https://api.festize.com/api/v1/fests/${FEST_ID}`;
const FESTIZE_API_ORIGIN = "https://api.festize.com";
const TIMEOUT_MS = 8000;

interface FetchOptions {
  timeoutMs?: number;
  retries?: number;
}

/**
 * Executes an authenticated request to the Festize API.
 */
async function festizeFetch<T>(
  path: string,
  options: FetchOptions = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const apiKey = process.env.FESTIZE_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 401,
      error: "FESTIZE_API_KEY is not configured on the server.",
    };
  }

  const url = path.startsWith("http") ? path : `${FESTIZE_BASE_URL}${path}`;
  const retries = options.retries ?? 1;
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store", // We manage our own persistent caching
      });

      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as T;
        return { ok: true, status: res.status, data };
      }

      // Handle specific upstream statuses
      if (res.status === 404) {
        return { ok: false, status: 404, error: "Resource not found on Festize." };
      }

      if (res.status === 401 || res.status === 403) {
        return { ok: false, status: res.status, error: "Festize API authentication or permission denied." };
      }

      if (res.status === 503 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }

      return {
        ok: false,
        status: res.status,
        error: `Festize API responded with status ${res.status}.`,
      };
    } catch (err: unknown) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      return {
        ok: false,
        status: isAbort ? 504 : 500,
        error: isAbort ? "Festize API request timed out." : "Network connection to Festize API failed.",
      };
    }
  }

  return { ok: false, status: 500, error: "Festize API request failed after retry." };
}

// =============================================================================
// 1. RESULTS
// =============================================================================

/**
 * Normalizes a result item by trimming whitespace from category names (e.g. "D Zone " -> "D Zone")
 * and ensuring official category IDs are linked.
 */
export function normalizeResultItem(item: FestizeResultItem): FestizeResultItem {
  const trimmedCategory = (item.categoryName || "").trim();
  const categoryId =
    item.categoryId ||
    Object.entries(OFFICIAL_FESTIZE_CATEGORY_IDS).find(
      ([name]) => name.toLowerCase() === trimmedCategory.toLowerCase()
    )?.[1];

  return {
    ...item,
    categoryName: trimmedCategory,
    ...(categoryId ? { categoryId } : {}),
  };
}

/**
 * Fetches all official published results with pagination handling.
 * Automatically saves persistent snapshot on success and provides stale fallback on failure.
 */
export async function fetchOfficialResults(): Promise<FestizeApiResponse<FestizeResultsResponse>> {
  const datasetId = "results";
  const cached = await getCacheSnapshot<FestizeResultsResponse>(datasetId);

  // Attempt fresh upstream fetch
  const allItems: FestizeResultItem[] = [];
  let cursor: string | null = null;
  let hasMore = true;
  let upstreamGeneratedAt: string | undefined;
  let fetchFailed = false;

  try {
    let pageCount = 0;
    while (hasMore && pageCount < 10) {
      pageCount++;
      const query: string = cursor
        ? `/results?limit=500&cursor=${encodeURIComponent(cursor)}`
        : `/results?limit=500`;

      const res = await festizeFetch<FestizeResultsResponse>(query);
      if (!res.ok || !res.data) {
        fetchFailed = true;
        break;
      }

      if (Array.isArray(res.data.items)) {
        allItems.push(...res.data.items.map(normalizeResultItem));
      }
      upstreamGeneratedAt = res.data.generatedAt;
      cursor = res.data.nextCursor || null;
      hasMore = Boolean(cursor);
    }
  } catch {
    fetchFailed = true;
  }

  // If successful, save persistent cache and return
  if (!fetchFailed) {
    const freshPayload: FestizeResultsResponse = {
      items: allItems,
      nextCursor: null,
      generatedAt: upstreamGeneratedAt || new Date().toISOString(),
    };
    const saved = await saveCacheSnapshot(datasetId, freshPayload, upstreamGeneratedAt);
    return {
      success: true,
      data: saved.payload,
      isStale: false,
      lastSyncTime: saved.lastSyncTime,
    };
  }

  // If upstream failed, use valid persistent cached snapshot
  if (cached && cached.payload) {
    const normalizedPayload: FestizeResultsResponse = {
      ...cached.payload,
      items: (cached.payload.items || []).map(normalizeResultItem),
    };
    return {
      success: true,
      data: normalizedPayload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  // No snapshot and upstream failed / key missing
  return {
    success: false,
    data: null,
    isStale: false,
    error: "Results are temporarily unavailable.",
  };
}

// =============================================================================
// 2. CATEGORIES / ZONES
// =============================================================================

export async function fetchOfficialCategories(): Promise<FestizeApiResponse<FestizeCategoriesResponse>> {
  const datasetId = "categories";
  const cached = await getCacheSnapshot<FestizeCategoriesResponse>(datasetId);

  const res = await festizeFetch<FestizeCategoriesResponse>("/categories");
  if (res.ok && res.data && Array.isArray(res.data.items)) {
    const normalizedItems = res.data.items.map((cat) => ({
      ...cat,
      name: (cat.name || "").trim(),
    }));
    const freshPayload: FestizeCategoriesResponse = { ...res.data, items: normalizedItems };
    const saved = await saveCacheSnapshot(datasetId, freshPayload);
    return {
      success: true,
      data: saved.payload,
      isStale: false,
      lastSyncTime: saved.lastSyncTime,
    };
  }

  if (cached && cached.payload) {
    const normalizedPayload: FestizeCategoriesResponse = {
      ...cached.payload,
      items: (cached.payload.items || []).map((cat) => ({
        ...cat,
        name: (cat.name || "").trim(),
      })),
    };
    return {
      success: true,
      data: normalizedPayload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  return {
    success: false,
    data: null,
    isStale: false,
    error: "Categories are temporarily unavailable.",
  };
}

// =============================================================================
// 3. TEAM SCORES & LEADERBOARD
// =============================================================================

export async function fetchOfficialTeamScores(
  categoryId?: string
): Promise<FestizeApiResponse<FestizeTeamScoresResponse>> {
  const datasetId = categoryId ? `team-scores:${categoryId}` : "team-scores:overall";
  const cached = await getCacheSnapshot<FestizeTeamScoresResponse>(datasetId);

  const path = categoryId
    ? `/team-scores?categoryId=${encodeURIComponent(categoryId)}`
    : "/team-scores";

  const res = await festizeFetch<FestizeTeamScoresResponse>(path);
  if (res.ok && res.data && Array.isArray(res.data.items)) {
    const saved = await saveCacheSnapshot(datasetId, res.data);
    return {
      success: true,
      data: saved.payload,
      isStale: false,
      lastSyncTime: saved.lastSyncTime,
    };
  }

  if (cached && cached.payload) {
    return {
      success: true,
      data: cached.payload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  return {
    success: false,
    data: null,
    isStale: false,
    error: "Team standings are temporarily unavailable.",
  };
}

// =============================================================================
// 4. SCHEDULE
// =============================================================================

export async function fetchOfficialSchedule(): Promise<FestizeApiResponse<FestizeScheduleResponse>> {
  const datasetId = "schedule";
  const cached = await getCacheSnapshot<FestizeScheduleResponse>(datasetId);

  const res = await festizeFetch<FestizeScheduleResponse>("/schedule");
  if (res.ok && res.data && Array.isArray(res.data.items)) {
    const saved = await saveCacheSnapshot(datasetId, res.data);
    return {
      success: true,
      data: saved.payload,
      isStale: false,
      lastSyncTime: saved.lastSyncTime,
    };
  }

  if (cached && cached.payload) {
    return {
      success: true,
      data: cached.payload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  return {
    success: false,
    data: null,
    isStale: false,
    error: "Festival schedule is temporarily unavailable.",
  };
}

// =============================================================================
// 5. GALLERY (FESTIZE SOURCE)
// =============================================================================

export async function fetchOfficialFestizeGallery(): Promise<FestizeApiResponse<FestizeGalleryResponse>> {
  const datasetId = "gallery";
  const cached = await getCacheSnapshot<FestizeGalleryResponse>(datasetId);

  const res = await festizeFetch<FestizeGalleryResponse>("/gallery");
  if (res.ok && res.data && Array.isArray(res.data.items)) {
    // Ensure public URLs are prefixed with Festize API origin as specified in guide
    const normalizedItems = res.data.items.map((item) => ({
      url: item.url.startsWith("http") ? item.url : `${FESTIZE_API_ORIGIN}${item.url}`,
      alt: item.alt || "Festival Photograph",
    }));

    const normalizedData: FestizeGalleryResponse = { items: normalizedItems };
    const saved = await saveCacheSnapshot(datasetId, normalizedData);
    return {
      success: true,
      data: saved.payload,
      isStale: false,
      lastSyncTime: saved.lastSyncTime,
    };
  }

  if (cached && cached.payload) {
    return {
      success: true,
      data: cached.payload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  return {
    success: false,
    data: null,
    isStale: false,
    error: "Festize gallery photographs are temporarily unavailable.",
  };
}

// =============================================================================
// 6. STUDENT PORTAL PARTICIPANT LOOKUP (FESTIZE AUTHORITATIVE ONLY)
// =============================================================================

/**
 * Looks up a student by official Festize chest number.
 * Privacy rule: Never stored in shared public cache.
 */
export async function fetchOfficialParticipant(
  chestNumber: string
): Promise<{ success: boolean; data?: FestizeParticipant | null; notFound?: boolean; error?: string }> {
  const cleanChest = chestNumber.trim();
  if (!cleanChest || cleanChest.length > 30 || !/^[a-zA-Z0-9_-]+$/.test(cleanChest)) {
    return {
      success: false,
      notFound: true,
      error: "No student found with that chest number. Please verify and try again.",
    };
  }

  const res = await festizeFetch<FestizeParticipant>(
    `/participants/${encodeURIComponent(cleanChest)}`
  );

  if (res.ok && res.data) {
    return {
      success: true,
      data: res.data,
    };
  }

  if (res.status === 404) {
    return {
      success: false,
      notFound: true,
      error: "No student found with that chest number. Please verify and try again.",
    };
  }

  return {
    success: false,
    error: res.error || "Student profile service is temporarily unavailable.",
  };
}

// =============================================================================
// 7. RESULT POSTER TEMPLATES DISCOVERY & PROXY
// =============================================================================

/**
 * Discovers and caches available official Festize poster templates.
 * Preserves the exact template order returned by Festize.
 * Falls back to last-known-good cache snapshot if upstream temporarily fails.
 */
export async function fetchOfficialPosterTemplates(): Promise<FestizeApiResponse<FestizePosterTemplatesResponse>> {
  const datasetId = "poster-templates";
  const cached = await getCacheSnapshot<FestizePosterTemplatesResponse>(datasetId);

  const res = await festizeFetch<FestizePosterTemplatesResponse>("/poster-templates");

  if (res.ok && res.data && Array.isArray(res.data.items)) {
    // Validate and sanitize template items
    const validatedItems: FestizePosterTemplate[] = res.data.items
      .filter((item): item is FestizePosterTemplate =>
        Boolean(item && typeof item.id === "string" && typeof item.name === "string" && item.id.trim().length > 0)
      )
      .map((item) => ({
        id: item.id.trim(),
        name: item.name.trim(),
      }));

    if (validatedItems.length > 0) {
      const freshPayload: FestizePosterTemplatesResponse = { items: validatedItems };
      const saved = await saveCacheSnapshot(datasetId, freshPayload);
      return {
        success: true,
        data: saved.payload,
        isStale: false,
        lastSyncTime: saved.lastSyncTime,
      };
    }
  }

  // If upstream fetch failed or returned invalid data, fall back to cached snapshot
  if (cached && cached.payload && Array.isArray(cached.payload.items) && cached.payload.items.length > 0) {
    return {
      success: true,
      data: cached.payload,
      isStale: true,
      lastSyncTime: cached.lastSyncTime,
    };
  }

  return {
    success: false,
    data: null,
    isStale: false,
    error: "Poster templates are temporarily unavailable.",
  };
}

/**
 * Resolves the official poster URL for a published program and optional template.
 * Backward compatible: if templateId is omitted, returns Festize's default template.
 */
export async function fetchPosterUrl(
  programId: string,
  templateId?: string
): Promise<{ ok: boolean; data?: FestizePosterUrlResponse; error?: string }> {
  const cleanId = programId.trim();
  if (!cleanId || !/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    return { ok: false, error: "Invalid program identifier." };
  }

  const cleanTemplate = templateId?.trim();
  if (cleanTemplate && !/^[a-zA-Z0-9_-]+$/.test(cleanTemplate)) {
    return { ok: false, error: "Invalid template identifier." };
  }

  const queryPath = cleanTemplate
    ? `/posters/${encodeURIComponent(cleanId)}/url?template=${encodeURIComponent(cleanTemplate)}`
    : `/posters/${encodeURIComponent(cleanId)}/url`;

  const res = await festizeFetch<FestizePosterUrlResponse>(queryPath);

  if (res.ok && res.data?.url) {
    // If a specific template was requested, verify Festize returned that template
    if (cleanTemplate && res.data.templateId && res.data.templateId !== cleanTemplate) {
      return { ok: false, error: "Requested poster template not available upstream." };
    }

    // Normalize url to include template parameter so subsequent requests route correctly
    let normalizedUrl = res.data.url;
    const effectiveTemplate = cleanTemplate || res.data.templateId;
    if (effectiveTemplate && !normalizedUrl.includes("template=")) {
      const sep = normalizedUrl.includes("?") ? "&" : "?";
      normalizedUrl = `${normalizedUrl}${sep}template=${encodeURIComponent(effectiveTemplate)}`;
    }

    return { ok: true, data: { ...res.data, url: normalizedUrl } };
  }

  return { ok: false, error: res.error || "Poster not found for this program." };
}

/**
 * Fetches the binary PNG poster image from Festize securely with server-side auth.
 * Strictly prevents open proxy / SSRF vulnerabilities by validating target URL origin.
 * Accepts optional templateId to download specific template layout.
 */
export async function fetchPosterBinary(
  programId: string,
  templateId?: string
): Promise<{ ok: boolean; status: number; buffer?: Buffer; contentType?: string; error?: string }> {
  const posterMeta = await fetchPosterUrl(programId, templateId);
  if (!posterMeta.ok || !posterMeta.data?.url) {
    return { ok: false, status: 404, error: posterMeta.error || "Poster URL resolution failed." };
  }

  const relativeUrl = posterMeta.data.url;
  // Strict origin validation: must be relative path or match Festize API origin
  let fullUrl: string;
  if (relativeUrl.startsWith("/")) {
    fullUrl = `${FESTIZE_API_ORIGIN}${relativeUrl}`;
  } else if (relativeUrl.startsWith(FESTIZE_API_ORIGIN)) {
    fullUrl = relativeUrl;
  } else {
    return { ok: false, status: 400, error: "Unauthorized upstream poster target origin." };
  }

  // Ensure template query parameter is included on the poster binary endpoint
  // so Festize matches the template version and renders the requested template layout
  const effectiveTemplate = templateId?.trim() || posterMeta.data.templateId;
  if (effectiveTemplate && !fullUrl.includes("template=")) {
    const separator = fullUrl.includes("?") ? "&" : "?";
    fullUrl = `${fullUrl}${separator}template=${encodeURIComponent(effectiveTemplate)}`;
  }

  const apiKey = process.env.FESTIZE_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, status: 401, error: "Missing server API key for poster proxy." };
  }

  try {
    const res = await fetch(fullUrl, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (res.status === 503) {
      return { ok: false, status: 503, error: "Too many posters rendering at once. Try again in a few seconds." };
    }

    if (!res.ok) {
      return { ok: false, status: res.status, error: `Poster fetch failed with upstream status ${res.status}.` };
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = res.headers.get("content-type") || "image/png";

    return {
      ok: true,
      status: 200,
      buffer,
      contentType,
    };
  } catch (err: unknown) {
    return { ok: false, status: 500, error: "Failed to download poster image stream." };
  }
}
