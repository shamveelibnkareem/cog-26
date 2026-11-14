/**
 * Cryptographically Secure RBAC & Authentication Utilities for Cognizium '26
 *
 * Implements HMAC-SHA256 signed session tokens using Web Crypto API.
 * Compatible with Next.js 15 App Router, Server Actions, Server Components, and Edge Middleware.
 */

const AUTH_SECRET = process.env.AUTH_SECRET;
if (typeof window === "undefined" && !AUTH_SECRET) {
  throw new Error(
    "FATAL: AUTH_SECRET env var is required. Generate one with: openssl rand -hex 32"
  );
}

export const ROLE_PASSWORDS: Record<string, string> = {
  admin: process.env.ADMIN_PASSWORD!,
  judge: process.env.JUDGE_PASSWORD!,
  invigilator: process.env.INVIGILATOR_PASSWORD!,
  "prize-team": process.env.PRIZE_PASSWORD!,
  media: process.env.MEDIA_PASSWORD!,
  announce: process.env.ANNOUNCE_PASSWORD!,
  teamleader: process.env.TEAM_LEADER_PASSWORD!,
};

if (typeof window === "undefined" && Object.values(ROLE_PASSWORDS).some((p) => !p)) {
  throw new Error(
    "FATAL: portal passwords missing. Set JUDGE_PASSWORD, INVIGILATOR_PASSWORD, " +
    "PRIZE_PASSWORD, MEDIA_PASSWORD, ANNOUNCE_PASSWORD, TEAM_LEADER_PASSWORD (and ADMIN_PASSWORD)."
  );
}

export const ROLE_COOKIE_NAME = "cog_role_session";
export const ANNOUNCE_COOKIE_NAME = "cog_announce_session";

async function getCryptoKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return await crypto.subtle.importKey(
    "raw",
    enc.encode(AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBuffer(hex: string): ArrayBuffer {
  const bytes = new Uint8Array(Math.ceil(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes.buffer;
}

/**
 * Creates an HMAC-SHA256 signed session token for a specific role.
 */
export async function createSignedRoleToken(role: string): Promise<string> {
  const timestamp = Date.now();
  const payload = `${role}:${timestamp}`;
  const enc = new TextEncoder();
  const key = await getCryptoKey();
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const signature = bufferToHex(sigBuffer);
  return `${payload}:${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token.
 * Returns the verified role string if valid and unexpired (7 days), or null if invalid.
 */
export async function verifySignedRoleToken(token?: string | null): Promise<string | null> {
  if (!token) return null;
  const parts = token.split(":");
  if (parts.length !== 3) return null;
  const [role, timestampStr, signature] = parts;
  const timestamp = Number(timestampStr);

  // Expiration: 7 days
  if (isNaN(timestamp) || Date.now() - timestamp > 7 * 24 * 60 * 60 * 1000) {
    return null;
  }

  try {
    const payload = `${role}:${timestamp}`;
    const enc = new TextEncoder();
    const key = await getCryptoKey();
    const sigBytes = hexToBuffer(signature);
    const isValid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(payload));
    if (isValid) {
      return role;
    }
  } catch (err) {
    console.error("[auth] Token verification error:", err);
  }

  return null;
}
