/**
 * COGNIZIUM 2026 — Phase B: Live Supabase Rate Limiting Verification
 * Tests the real SupabaseRateLimitAdapter against live Supabase PostgreSQL.
 */

import {
  getClientIp,
  hashClientIdentifier,
  checkParticipantRateLimit,
  setRateLimitAdapterForTesting,
  SupabaseRateLimitAdapter,
} from "../src/lib/festize/rateLimiter";
import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";

// Load .env.local
const envContent = fs.readFileSync(".env.local", "utf8");
envContent.split("\n").forEach((line) => {
  const [k, ...v] = line.trim().split("=");
  if (k && !k.startsWith("#")) process.env[k] = v.join("=");
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

function makeReq(ip: string) {
  return new Request("http://localhost:3000/api/festize/participants/H101", {
    headers: { "x-forwarded-for": ip },
  });
}

async function runLiveRateLimitVerification() {
  console.log("======================================================================");
  console.log("Cognizium 2026 — Phase B: Live Supabase Rate Limiter Verification");
  console.log("======================================================================");

  // Ensure production Supabase adapter is active
  const liveAdapter = new SupabaseRateLimitAdapter();
  setRateLimitAdapterForTesting(liveAdapter);

  const testIp1 = "198.51.100.1";
  const testIp2 = "198.51.100.2";
  const testKey1 = hashClientIdentifier(testIp1);
  const testKey2 = hashClientIdentifier(testIp2);

  // Clean up any previous test keys first
  await supabase.from("festize_rate_limits").delete().in("key", [testKey1, testKey2]);

  try {
    // 1. Verify sequential requests 1–10
    console.log("[1] Testing sequential requests 1 to 10 for test IP 1...");
    let passed1to10 = true;
    for (let i = 1; i <= 10; i++) {
      const res = await checkParticipantRateLimit(makeReq(testIp1));
      if (!res.allowed || res.currentCount !== i || res.remaining !== 10 - i) {
        passed1to10 = false;
        console.error(`Request ${i} unexpected:`, res);
        break;
      }
    }
    console.log(`[1] Requests 1–10 Allowed with correct remaining counts?:`, passed1to10 ? "PASS" : "FAIL");

    // 2. Request 11 must be rejected
    console.log("\n[2] Testing request 11 (must exceed quota)...");
    const res11 = await checkParticipantRateLimit(makeReq(testIp1));
    console.log("[2] Request 11 evaluation:", {
      allowed: res11.allowed,
      currentCount: res11.currentCount,
      remaining: res11.remaining,
      retryAfter: res11.retryAfter,
      resetAt: res11.resetAt,
    });
    const passed11 = !res11.allowed && res11.currentCount === 11 && res11.retryAfter > 0;
    console.log("[2] Request 11 Rejected with valid Retry-After?:", passed11 ? "PASS" : "FAIL");

    // 3. Different chest numbers share the same budget
    console.log("\n[3] Testing different chest numbers from test IP 1...");
    const diffChestReq = new Request("http://localhost:3000/api/festize/participants/C999", {
      headers: { "x-forwarded-for": testIp1 },
    });
    const resDiffChest = await checkParticipantRateLimit(diffChestReq);
    console.log("[3] Different chest query rejected under same budget?:", !resDiffChest.allowed ? "PASS" : "FAIL");

    // 4. Separate client IP identity has independent budget
    console.log("\n[4] Testing independent budget for test IP 2...");
    const resIp2 = await checkParticipantRateLimit(makeReq(testIp2));
    console.log("[4] Test IP 2 evaluation:", {
      allowed: resIp2.allowed,
      currentCount: resIp2.currentCount,
      remaining: resIp2.remaining,
    });
    const passedIp2 = resIp2.allowed && resIp2.currentCount === 1 && resIp2.remaining === 9;
    console.log("[4] Test IP 2 allowed with independent budget?:", passedIp2 ? "PASS" : "FAIL");

    // 5. Concurrency test on fresh test IP 3
    console.log("\n[5] Testing concurrency (15 concurrent requests against fresh IP)...");
    const testIp3 = "198.51.100.3";
    const testKey3 = hashClientIdentifier(testIp3);
    await supabase.from("festize_rate_limits").delete().eq("key", testKey3);

    const concurrentPromises = Array.from({ length: 15 }, () =>
      checkParticipantRateLimit(makeReq(testIp3))
    );
    const concurrentResults = await Promise.all(concurrentPromises);
    const allowedCount = concurrentResults.filter((r) => r.allowed).length;
    const rejectedCount = concurrentResults.filter((r) => !r.allowed).length;
    console.log(`[5] Concurrency outcome: Allowed = ${allowedCount}, Rejected = ${rejectedCount}`);
    const passedConcurrency = allowedCount === 10 && rejectedCount === 5;
    console.log("[5] Concurrency strictly enforced exactly 10 allowed, 5 rejected?:", passedConcurrency ? "PASS" : "FAIL");

    // 6. Direct Database Inspection of Stored Rate Limit Records
    console.log("\n[6] Inspecting live Supabase public.festize_rate_limits table...");
    const { data: dbRecords } = await supabase
      .from("festize_rate_limits")
      .select("key, count, window_start, expires_at, updated_at")
      .in("key", [testKey1, testKey2, testKey3]);

    console.log("[6] DB Records found in festize_rate_limits:", dbRecords?.length);
    dbRecords?.forEach((r) => {
      console.log(`    Key: ${r.key.slice(0, 20)}... | Count: ${r.count} | Expires: ${r.expires_at}`);
    });

    // Cleanup all test records
    await supabase.from("festize_rate_limits").delete().in("key", [testKey1, testKey2, testKey3]);
    console.log("\n[7] Reversible test records cleaned up from database.");

    if (!passed1to10 || !passed11 || !passedIp2 || !passedConcurrency) {
      throw new Error("One or more live rate limiter checks failed!");
    }

    console.log("\n======================================================================");
    console.log("LIVE SUPABASE RATE LIMITING VERIFIED 100% OPERATIONAL!");
    console.log("======================================================================");
  } catch (err) {
    console.error("Live verification error:", err);
    process.exit(1);
  }
}

runLiveRateLimitVerification();
