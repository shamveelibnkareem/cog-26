import { VideoDestination, VideoMediaType, VideoPlatform } from "./types";

export interface ParsedMediaUrl {
  platform: VideoPlatform;
  mediaType: VideoMediaType;
  platformId: string;
  canonicalUrl: string;
  defaultDestination: VideoDestination;
  embedUrl: string;
}

const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
]);

/**
 * Checks if a hostname resolves to a private or loopback IP pattern.
 * SSRF defense for server-side fetches.
 */
export function isDisallowedOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();

  // Localhost or loopback
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  // IPv4 Private ranges: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 (link-local)
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const oct1 = parseInt(ipv4Match[1], 10);
    const oct2 = parseInt(ipv4Match[2], 10);

    if (oct1 === 10) return true;
    if (oct1 === 127) return true;
    if (oct1 === 169 && oct2 === 254) return true;
    if (oct1 === 172 && oct2 >= 16 && oct2 <= 31) return true;
    if (oct1 === 192 && oct2 === 168) return true;
    if (oct1 === 0) return true;
  }

  return false;
}

/**
 * Parses and strictly validates a media URL (YouTube or Instagram).
 * Rejects untrusted domains, malicious protocols, and invalid path structures.
 */
export function parseMediaUrl(inputUrl: string): { success: true; data: ParsedMediaUrl } | { success: false; error: string } {
  if (!inputUrl || typeof inputUrl !== "string") {
    return { success: false, error: "Please provide a valid URL string." };
  }

  const trimmed = inputUrl.trim();
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return { success: false, error: "Invalid URL structure. Ensure it begins with https://" };
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return { success: false, error: "Only HTTP and HTTPS URLs are permitted." };
  }

  // Reject URLs containing userinfo (e.g. https://user:pass@example.com)
  if (parsedUrl.username || parsedUrl.password) {
    return { success: false, error: "Credentials in URL are strictly prohibited." };
  }

  const host = parsedUrl.hostname.toLowerCase();

  if (isDisallowedOrPrivateHost(host)) {
    return { success: false, error: "Access to private or local network hosts is blocked." };
  }

  // 1. YouTube Handling
  if (ALLOWED_YOUTUBE_HOSTS.has(host)) {
    let videoId = "";
    let isShort = false;

    if (host === "youtu.be") {
      // https://youtu.be/{id}
      videoId = parsedUrl.pathname.replace(/^\/+/, "").split("/")[0] || "";
    } else if (parsedUrl.pathname.startsWith("/shorts/")) {
      // https://www.youtube.com/shorts/{id}
      videoId = parsedUrl.pathname.replace(/^\/shorts\/+/, "").split("/")[0] || "";
      isShort = true;
    } else if (parsedUrl.pathname.startsWith("/embed/")) {
      // https://www.youtube.com/embed/{id}
      videoId = parsedUrl.pathname.replace(/^\/embed\/+/, "").split("/")[0] || "";
    } else if (parsedUrl.pathname === "/watch") {
      // https://www.youtube.com/watch?v={id}
      videoId = parsedUrl.searchParams.get("v") || "";
    }

    // Clean videoId
    videoId = videoId.trim();

    // YouTube IDs are typically 11 chars containing [a-zA-Z0-9_-]
    if (!videoId || !/^[a-zA-Z0-9_-]{6,16}$/.test(videoId)) {
      return { success: false, error: "Could not extract a valid YouTube video ID from the provided URL." };
    }

    const canonicalUrl = isShort 
      ? `https://www.youtube.com/shorts/${videoId}` 
      : `https://www.youtube.com/watch?v=${videoId}`;

    const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;

    return {
      success: true,
      data: {
        platform: "youtube",
        mediaType: isShort ? "short" : "video",
        platformId: videoId,
        canonicalUrl,
        defaultDestination: isShort ? "moments_in_motion" : "beyond_the_frame",
        embedUrl,
      },
    };
  }

  // 2. Instagram Handling
  if (ALLOWED_INSTAGRAM_HOSTS.has(host)) {
    const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
    // Typical paths: /reel/{shortcode}, /p/{shortcode}, /reels/{shortcode}, /tv/{shortcode}
    if (pathParts.length < 2) {
      return { success: false, error: "Please provide a link to an Instagram Reel or Post (/reel/{code} or /p/{code})." };
    }

    const segment = pathParts[0].toLowerCase();
    const shortcode = pathParts[1];

    if (!["reel", "reels", "p", "tv"].includes(segment)) {
      return { success: false, error: "Unsupported Instagram URL format. Expected /reel/{code} or /p/{code}." };
    }

    // Shortcodes are alphanumeric and may contain underscores or hyphens, typically 11 chars
    if (!shortcode || !/^[a-zA-Z0-9_-]{5,30}$/.test(shortcode)) {
      return { success: false, error: "Invalid Instagram shortcode extracted from URL." };
    }

    const canonicalUrl = `https://www.instagram.com/reel/${shortcode}/`;
    const embedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;

    return {
      success: true,
      data: {
        platform: "instagram",
        mediaType: "reel",
        platformId: shortcode,
        canonicalUrl,
        defaultDestination: "moments_in_motion",
        embedUrl,
      },
    };
  }

  return {
    success: false,
    error: "Unsupported platform. Supported URLs: YouTube (Videos and Shorts) and Instagram (Reels and Posts).",
  };
}

const ALLOWED_GOOGLE_DRIVE_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
]);

/**
 * Validates whether a given URL is a legitimate, secure HTTPS Google Drive link.
 * Rejects non-HTTPS protocols, localhost/private IPs, credentials, and non-Google Drive domains.
 */
export function isValidGoogleDriveUrl(inputUrl?: string | null): boolean {
  if (!inputUrl || typeof inputUrl !== "string") return false;
  const trimmed = inputUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase();
    if (isDisallowedOrPrivateHost(host)) return false;

    if (!ALLOWED_GOOGLE_DRIVE_HOSTS.has(host) && !host.endsWith(".drive.google.com")) {
      return false;
    }

    const pathname = parsed.pathname;
    const hasDrivePath =
      pathname.startsWith("/file/d/") ||
      pathname.startsWith("/drive/") ||
      pathname.startsWith("/open") ||
      pathname.startsWith("/uc") ||
      pathname.includes("/d/");

    const hasIdParam = parsed.searchParams.has("id");

    return hasDrivePath || hasIdParam;
  } catch {
    return false;
  }
}

/**
 * Validates whether a given URL is a legitimate, secure HTTPS Google Drive folder link.
 * Used for the centralized Supabase Gallery HD folder configuration.
 *
 * Accepts:
 *  - https://drive.google.com/drive/folders/{folderId}
 *  - https://drive.google.com/drive/u/{n}/folders/{folderId}
 *  - https://drive.google.com/drive/mobile/folders/{folderId}
 *  - https://drive.google.com/open?id={folderId}
 *  - With optional share parameters (?usp=sharing, ?usp=drive_link)
 *
 * Strictly rejects:
 *  - Single file links (e.g., /file/d/..., /uc?id=...)
 *  - Non-HTTPS protocols (http, javascript, data)
 *  - Non-Google Drive domains
 *  - Credentials in URL
 *  - Private / loopback IP addresses
 *  - Empty or missing folder identifiers
 */
export function isValidGoogleDriveFolderUrl(inputUrl?: string | null): boolean {
  if (!inputUrl || typeof inputUrl !== "string") return false;
  const trimmed = inputUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase();
    if (isDisallowedOrPrivateHost(host)) return false;

    if (!ALLOWED_GOOGLE_DRIVE_HOSTS.has(host) && !host.endsWith(".drive.google.com")) {
      return false;
    }

    const pathname = parsed.pathname;

    // Explicitly reject single file paths
    if (
      pathname.startsWith("/file/d/") ||
      pathname.includes("/file/") ||
      pathname.startsWith("/uc")
    ) {
      return false;
    }

    // Match /drive/folders/{folderId} or /drive/u/{n}/folders/{folderId} or /drive/mobile/folders/{folderId}
    const folderMatch = pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch && folderMatch[1] && folderMatch[1].length >= 5) {
      return true;
    }

    // Match /open?id={folderId} or ?id={folderId} when on /open or /drive
    if (pathname.startsWith("/open") || pathname.startsWith("/drive")) {
      const idParam = parsed.searchParams.get("id");
      if (idParam && idParam.trim().length >= 5 && /^[a-zA-Z0-9_-]+$/.test(idParam.trim())) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Extracts the folder ID from a valid Google Drive folder link.
 */
export function extractGoogleDriveFolderId(inputUrl?: string | null): string | null {
  if (!isValidGoogleDriveFolderUrl(inputUrl)) return null;

  try {
    const parsed = new URL(inputUrl!.trim());
    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch && folderMatch[1]) {
      return folderMatch[1];
    }
    const idParam = parsed.searchParams.get("id");
    if (idParam && idParam.trim()) {
      return idParam.trim();
    }
  } catch {}

  return null;
}


