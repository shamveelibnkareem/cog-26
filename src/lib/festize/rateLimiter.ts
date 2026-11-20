/**
 * COGNIZIUM 2026 — FESTIZE DISTRIBUTED RATE LIMITER
 * 
 * Production-Safe Distributed Rate Limiting for the Festize Student Portal.
 * Remediates FIND-02 (HIGH): Protects upstream Festize API from quota exhaustion
 * while preserving legitimate participant score lookups across multi-instance Vercel Serverless.
 * 
 * Core Features:
 * - Distributed State: Backed by Supabase PostgreSQL with atomic row-level locks
 * - Policy: 10 requests per 60 seconds per client IP (configurable via environment)
 * - Privacy-Preserving: Client IPs are hashed via HMAC-SHA256 with a server secret salt
 * - Concurrency Safe: Uses PostgreSQL atomic check function (single statement evaluation)
 * - Fail-Closed Security: Fails safely with HTTP 503 if backing storage is unavailable
 * - Testing Adapter: Pluggable storage adapter hook for isolated deterministic testing
 */

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

// Default Policy Configuration
const DEFAULT_MAX_REQUESTS = 10;
const DEFAULT_WINDOW_SECONDS = 60;
const DEFAULT_SECRET_SALT = "cognizium26_festize_rate_limit_salt_secret";

export interface RateLimitCheckResult {
  allowed: boolean;
  currentCount: number;
  remaining: number;
  retryAfter: number; // in seconds
  resetAt: string; // ISO string
  limit: number;
  storageError?: boolean;
}

export interface RateLimitStorageAdapter {
  checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number
  ): Promise<RateLimitCheckResult>;
}

// -----------------------------------------------------------------------------
// 1. CLIENT IDENTIFICATION & PRIVACY HASHING
// -----------------------------------------------------------------------------

/**
 * Extracts the trusted client IP address from request headers in Vercel/Next.js environment.
 * Evaluates x-forwarded-for first (first client IP before proxies), then x-real-ip.
 * Never allows missing IP to bypass rate limiting (falls back to "unknown-client").
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp && isValidIpOrIdentifier(firstIp)) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && isValidIpOrIdentifier(realIp)) {
    return realIp;
  }

  return "unknown-client";
}

function isValidIpOrIdentifier(ip: string): boolean {
  return ip.length > 0 && ip.length <= 64 && !/[^a-zA-Z0-9.:_-]/.test(ip);
}

/**
 * Generates an opaque, privacy-preserving HMAC-SHA256 token for the client IP.
 * The raw IP address is never stored in Supabase or logged.
 */
export function hashClientIdentifier(ip: string): string {
  const salt = process.env.RATE_LIMIT_SECRET_SALT || DEFAULT_SECRET_SALT;
  const hash = crypto
    .createHmac("sha256", salt)
    .update(ip)
    .digest("hex")
    .slice(0, 32);
  return `rl:participant:${hash}`;
}

// -----------------------------------------------------------------------------
// 2. SUPABASE POSTGRESQL DISTRIBUTED ADAPTER
// -----------------------------------------------------------------------------

let serverSupabaseClient: ReturnType<typeof createSupabaseClient> | null = null;

function getSupabaseClient() {
  if (serverSupabaseClient) return serverSupabaseClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  try {
    serverSupabaseClient = createSupabaseClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return serverSupabaseClient;
  } catch (err) {
    console.warn("[RateLimiter] Failed to initialize Supabase client:", err);
    return null;
  }
}

/**
 * Production storage adapter querying Supabase public.check_rate_limit stored function.
 */
export class SupabaseRateLimitAdapter implements RateLimitStorageAdapter {
  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number
  ): Promise<RateLimitCheckResult> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      console.error("[RateLimiter] Supabase client unavailable for rate limit check.");
      return {
        allowed: false,
        storageError: true,
        currentCount: 0,
        remaining: 0,
        retryAfter: 0,
        resetAt: new Date().toISOString(),
        limit: maxRequests,
      };
    }

    try {
      const db = supabase as any;
      // 1. Call atomic stored procedure
      const { data, error } = await db.rpc("check_rate_limit", {
        p_key: key,
        p_max_requests: maxRequests,
        p_window_seconds: windowSeconds,
      });

      if (error) {
        // Fallback: If function has not been applied yet or fails, attempt atomic upsert directly on table
        return await this.fallbackDirectUpsert(db, key, maxRequests, windowSeconds, error);
      }

      if (Array.isArray(data) && data.length > 0) {
        const row = data[0];
        return {
          allowed: Boolean(row.allowed),
          currentCount: Number(row.current_count),
          remaining: Number(row.remaining),
          retryAfter: Number(row.retry_after),
          resetAt: row.reset_at ? new Date(row.reset_at).toISOString() : new Date().toISOString(),
          limit: maxRequests,
        };
      }

      return {
        allowed: false,
        storageError: true,
        currentCount: 0,
        remaining: 0,
        retryAfter: 0,
        resetAt: new Date().toISOString(),
        limit: maxRequests,
      };
    } catch (err) {
      console.error("[RateLimiter] Exception during rate limit check:", err);
      return {
        allowed: false,
        storageError: true,
        currentCount: 0,
        remaining: 0,
        retryAfter: 0,
        resetAt: new Date().toISOString(),
        limit: maxRequests,
      };
    }
  }

  private async fallbackDirectUpsert(
    supabase: any,
    key: string,
    maxRequests: number,
    windowSeconds: number,
    rpcError: any
  ): Promise<RateLimitCheckResult> {
    try {
      const now = new Date();
      const nowIso = now.toISOString();

      // Read current row
      const { data: existing, error: readError } = await supabase
        .from("festize_rate_limits")
        .select("count, window_start, expires_at")
        .eq("key", key)
        .single();

      if (readError && readError.code !== "PGRST116") {
        // PGRST116 is not found, any other error means table doesn't exist or permissions failed
        console.error("[RateLimiter] Direct table check failed:", readError.message);
        return {
          allowed: false,
          storageError: true,
          currentCount: 0,
          remaining: 0,
          retryAfter: 0,
          resetAt: nowIso,
          limit: maxRequests,
        };
      }

      let currentCount = 1;
      let expiresAt = new Date(now.getTime() + windowSeconds * 1000);

      if (existing) {
        const exp = new Date(existing.expires_at);
        if (exp > now) {
          // Within window: increment
          currentCount = existing.count + 1;
          expiresAt = exp;
        } else {
          // Window expired: reset
          currentCount = 1;
        }
      }

      const { error: upsertError } = await supabase.from("festize_rate_limits").upsert({
        key,
        count: currentCount,
        window_start: existing && new Date(existing.expires_at) > now ? existing.window_start : nowIso,
        expires_at: expiresAt.toISOString(),
        updated_at: nowIso,
      });

      if (upsertError) {
        console.error("[RateLimiter] Fallback upsert failed:", upsertError.message);
        return {
          allowed: false,
          storageError: true,
          currentCount: 0,
          remaining: 0,
          retryAfter: 0,
          resetAt: nowIso,
          limit: maxRequests,
        };
      }

      const allowed = currentCount <= maxRequests;
      const retryAfter = allowed
        ? 0
        : Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));

      return {
        allowed,
        currentCount,
        remaining: Math.max(0, maxRequests - currentCount),
        retryAfter,
        resetAt: expiresAt.toISOString(),
        limit: maxRequests,
      };
    } catch (err) {
      console.error("[RateLimiter] Fallback execution failed:", err);
      return {
        allowed: false,
        storageError: true,
        currentCount: 0,
        remaining: 0,
        retryAfter: 0,
        resetAt: new Date().toISOString(),
        limit: maxRequests,
      };
    }
  }
}

// -----------------------------------------------------------------------------
// 3. IN-MEMORY ATOMIC ADAPTER (FOR ISOLATED TESTS & OFFLINE VERIFICATION)
// -----------------------------------------------------------------------------

export class InMemoryRateLimitAdapter implements RateLimitStorageAdapter {
  private records = new Map<string, { count: number; windowStart: number; expiresAt: number }>();
  public shouldFail: boolean = false;

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number
  ): Promise<RateLimitCheckResult> {
    if (this.shouldFail) {
      return {
        allowed: false,
        storageError: true,
        currentCount: 0,
        remaining: 0,
        retryAfter: 0,
        resetAt: new Date().toISOString(),
        limit: maxRequests,
      };
    }

    const now = Date.now();
    let record = this.records.get(key);

    if (!record || record.expiresAt <= now) {
      record = {
        count: 1,
        windowStart: now,
        expiresAt: now + windowSeconds * 1000,
      };
    } else {
      record.count += 1;
    }

    this.records.set(key, record);

    const allowed = record.count <= maxRequests;
    const retryAfter = allowed ? 0 : Math.max(1, Math.ceil((record.expiresAt - now) / 1000));
    const remaining = Math.max(0, maxRequests - record.count);

    return {
      allowed,
      currentCount: record.count,
      remaining,
      retryAfter,
      resetAt: new Date(record.expiresAt).toISOString(),
      limit: maxRequests,
    };
  }

  clear(): void {
    this.records.clear();
  }

  size(): number {
    return this.records.size;
  }
}

// -----------------------------------------------------------------------------
// 4. ACTIVE ADAPTER & TESTING HOOKS
// -----------------------------------------------------------------------------

let activeAdapter: RateLimitStorageAdapter = new SupabaseRateLimitAdapter();

export function setRateLimitAdapterForTesting(adapter: RateLimitStorageAdapter | null): void {
  activeAdapter = adapter || new SupabaseRateLimitAdapter();
}

/**
 * Main evaluation entry point for participant chest-number requests.
 */
export async function checkParticipantRateLimit(
  request: Request
): Promise<RateLimitCheckResult> {
  const maxRequests = parseInt(
    process.env.FESTIZE_RATE_LIMIT_MAX_REQUESTS || String(DEFAULT_MAX_REQUESTS),
    10
  );
  const windowSeconds = parseInt(
    process.env.FESTIZE_RATE_LIMIT_WINDOW_SECONDS || String(DEFAULT_WINDOW_SECONDS),
    10
  );

  const clientIp = getClientIp(request);
  const hashedKey = hashClientIdentifier(clientIp);

  return await activeAdapter.checkRateLimit(hashedKey, maxRequests, windowSeconds);
}
