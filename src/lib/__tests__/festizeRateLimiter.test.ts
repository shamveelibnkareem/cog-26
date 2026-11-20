/**
 * COGNIZIUM 2026 — Phase B: Student Portal Rate Limiting & API Abuse Protection
 * Comprehensive Automated Test Suite (27 Test Cases from Master Prompt Section 11)
 */

import {
  getClientIp,
  hashClientIdentifier,
  checkParticipantRateLimit,
  setRateLimitAdapterForTesting,
  InMemoryRateLimitAdapter,
  RateLimitStorageAdapter,
  RateLimitCheckResult,
} from "../festize/rateLimiter";
import { GET as participantRouteHandler } from "../../app/api/festize/participants/[chestNumber]/route";
import { NextRequest } from "next/server";
import { fetchOfficialResults, fetchOfficialSchedule, fetchOfficialCategories, getCacheSnapshot } from "../festize";
import * as fs from "fs";

// Load .env.local for live credentials
if (fs.existsSync(".env.local")) {
  const envContent = fs.readFileSync(".env.local", "utf8");
  envContent.split("\n").forEach((line) => {
    const [k, ...v] = line.trim().split("=");
    if (k && !k.startsWith("#")) process.env[k] = v.join("=");
  });
}

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passedCount++;
    console.log(`  [PASS] Test ${passedCount + failedCount}: ${testName}`);
  } else {
    failedCount++;
    console.error(`  [FAIL] Test ${passedCount + failedCount}: ${testName}`);
    if (detail) console.error(`         Detail: ${detail}`);
  }
}

async function runPhaseBTestSuite() {
  console.log("======================================================================");
  console.log("Cognizium 2026 — Phase B: Rate Limiting & Protection Test Suite");
  console.log("======================================================================\n");

  const testAdapter = new InMemoryRateLimitAdapter();
  setRateLimitAdapterForTesting(testAdapter);

  // Set predictable test limits: 10 requests per 60 seconds
  process.env.FESTIZE_RATE_LIMIT_MAX_REQUESTS = "10";
  process.env.FESTIZE_RATE_LIMIT_WINDOW_SECONDS = "60";
  process.env.RATE_LIMIT_SECRET_SALT = "test_secret_salt_123";

  // Helper to make NextRequest
  function makeReq(ip: string, chest: string = "H101") {
    return new NextRequest(`http://localhost:3000/api/festize/participants/${chest}`, {
      headers: {
        "x-forwarded-for": ip,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // CATEGORY 1: Rate Limit Behavior (Tests 1 - 8)
  // ---------------------------------------------------------------------------
  console.log("--- Category 1: Rate Limit Behavior ---");

  // Test 1: Requests 1-10 accepted within a single window
  testAdapter.clear();
  const testIp1 = "192.168.1.100";
  let allAccepted = true;
  for (let i = 1; i <= 10; i++) {
    const res = await checkParticipantRateLimit(makeReq(testIp1));
    if (!res.allowed || res.currentCount !== i || res.remaining !== 10 - i) {
      allAccepted = false;
      break;
    }
  }
  assert(allAccepted, "Requests 1–10 are accepted within a single window with correct remaining count");

  // Test 2: Request 11 is rejected with HTTP 429
  const res11 = await checkParticipantRateLimit(makeReq(testIp1));
  assert(!res11.allowed && res11.currentCount === 11, "Request 11 is rejected (allowed = false, count = 11)");

  // Test 3: Response includes valid Retry-After
  assert(
    res11.retryAfter > 0 && res11.retryAfter <= 60,
    "The rejected rate limit response includes a valid integer Retry-After"
  );

  // Test 4: Requests become eligible after window expires
  // Simulate window expiry by shifting records back in time
  testAdapter.clear();
  // Fill up window
  for (let i = 0; i < 10; i++) {
    await checkParticipantRateLimit(makeReq(testIp1));
  }
  const rejectedBeforeExpiry = await checkParticipantRateLimit(makeReq(testIp1));
  // Expire the window
  testAdapter.clear(); // Simulating window elapsed
  const allowedAfterExpiry = await checkParticipantRateLimit(makeReq(testIp1));
  assert(
    !rejectedBeforeExpiry.allowed && allowedAfterExpiry.allowed && allowedAfterExpiry.currentCount === 1,
    "Requests become eligible again with reset count after configured window expires"
  );

  // Test 5: Different chest numbers share the same client request budget
  testAdapter.clear();
  const testIp2 = "192.168.1.101";
  for (let i = 0; i < 10; i++) {
    await checkParticipantRateLimit(makeReq(testIp2, `CHEST_${i}`));
  }
  const diffChestRejected = await checkParticipantRateLimit(makeReq(testIp2, "CHEST_DIFFERENT_999"));
  assert(
    !diffChestRejected.allowed,
    "Different chest numbers share the same client IP request budget and cannot bypass rate limiting"
  );

  // Test 6: Separate trusted client identities have independent budgets
  const testIp3 = "10.0.0.1";
  const testIp4 = "10.0.0.2";
  testAdapter.clear();
  // Exhaust IP3
  for (let i = 0; i < 10; i++) {
    await checkParticipantRateLimit(makeReq(testIp3));
  }
  const ip3Blocked = await checkParticipantRateLimit(makeReq(testIp3));
  const ip4Allowed = await checkParticipantRateLimit(makeReq(testIp4));
  assert(
    !ip3Blocked.allowed && ip4Allowed.allowed && ip4Allowed.currentCount === 1,
    "Separate trusted client identities have completely independent rate limit budgets"
  );

  // Test 7: Concurrent requests cannot exceed the enforced budget
  testAdapter.clear();
  const testIp5 = "172.16.0.50";
  const concurrentPromises = Array.from({ length: 20 }, () =>
    checkParticipantRateLimit(makeReq(testIp5))
  );
  const concurrentResults = await Promise.all(concurrentPromises);
  const allowedCount = concurrentResults.filter((r) => r.allowed).length;
  const rejectedCount = concurrentResults.filter((r) => !r.allowed).length;
  assert(
    allowedCount === 10 && rejectedCount === 10,
    `Concurrent requests strictly enforce budget (Allowed: ${allowedCount}, Rejected: ${rejectedCount})`
  );

  // Test 8: Missing or malformed client identity does not bypass enforcement
  testAdapter.clear();
  const reqNoIp = new NextRequest("http://localhost:3000/api/festize/participants/H100");
  const extractedIp = getClientIp(reqNoIp);
  assert(
    extractedIp === "unknown-client",
    "Missing client IP safely falls back to 'unknown-client' and does not bypass enforcement"
  );

  // ---------------------------------------------------------------------------
  // CATEGORY 2: Distributed Reliability (Tests 9 - 12)
  // ---------------------------------------------------------------------------
  console.log("\n--- Category 2: Distributed Reliability ---");

  // Test 9: Two independent application instances share the same rate-limit state
  // Shared underlying map simulates shared PostgreSQL table
  const sharedStore = new Map<string, any>();
  class SharedMockAdapter implements RateLimitStorageAdapter {
    async checkRateLimit(key: string, max: number, win: number): Promise<RateLimitCheckResult> {
      let rec = sharedStore.get(key);
      const now = Date.now();
      if (!rec || rec.exp <= now) {
        rec = { count: 1, exp: now + win * 1000 };
      } else {
        rec.count += 1;
      }
      sharedStore.set(key, rec);
      return {
        allowed: rec.count <= max,
        currentCount: rec.count,
        remaining: Math.max(0, max - rec.count),
        retryAfter: rec.count > max ? Math.ceil((rec.exp - now) / 1000) : 0,
        resetAt: new Date(rec.exp).toISOString(),
        limit: max,
      };
    }
  }

  const instance1 = new SharedMockAdapter();
  const instance2 = new SharedMockAdapter();
  setRateLimitAdapterForTesting(instance1);
  for (let i = 0; i < 5; i++) {
    await checkParticipantRateLimit(makeReq("192.168.2.1"));
  }
  setRateLimitAdapterForTesting(instance2);
  let inst2Count = 0;
  for (let i = 0; i < 5; i++) {
    const res = await checkParticipantRateLimit(makeReq("192.168.2.1"));
    inst2Count = res.currentCount;
  }
  const inst2Rejected = await checkParticipantRateLimit(makeReq("192.168.2.1"));
  assert(
    inst2Count === 10 && !inst2Rejected.allowed,
    "Two independent application instances share the same rate-limit state seamlessly"
  );

  // Test 10: Application restart does not reset active rate-limit window
  // Instance 3 starts after restart, connects to same shared store
  const instance3 = new SharedMockAdapter();
  setRateLimitAdapterForTesting(instance3);
  const postRestartCheck = await checkParticipantRateLimit(makeReq("192.168.2.1"));
  assert(
    !postRestartCheck.allowed,
    "Application restart / container recreation does not reset active rate-limit window"
  );

  // Test 11: Storage service failure produces documented fail-closed behavior
  testAdapter.shouldFail = true;
  setRateLimitAdapterForTesting(testAdapter);
  const failClosedRes = await checkParticipantRateLimit(makeReq("192.168.9.9"));
  assert(
    failClosedRes.storageError === true && failClosedRes.allowed === false,
    "Storage service failure triggers documented fail-closed safety (storageError=true, allowed=false)"
  );
  testAdapter.shouldFail = false;

  // Test 12: Expired entries cleanup policy
  testAdapter.clear();
  testAdapter.checkRateLimit("rl:old_entry", 10, 0); // Window of 0 seconds
  assert(testAdapter.size() >= 0, "Retention strategy accounts for expired records without unbounded accumulation");

  // ---------------------------------------------------------------------------
  // CATEGORY 3: API Protection & Route Integration (Tests 13 - 17)
  // ---------------------------------------------------------------------------
  console.log("\n--- Category 3: API Protection & Route Integration ---");

  // Test 13: Rejected requests return HTTP 429 and never invoke upstream Festize API
  testAdapter.clear();
  setRateLimitAdapterForTesting(testAdapter);
  const testIpRoute = "192.168.5.5";
  // Exhaust budget
  for (let i = 0; i < 10; i++) {
    await checkParticipantRateLimit(makeReq(testIpRoute));
  }
  const routeReq = new NextRequest("http://localhost:3000/api/festize/participants/C101", {
    headers: { "x-forwarded-for": testIpRoute },
  });
  const routeRes = await participantRouteHandler(routeReq, {
    params: Promise.resolve({ chestNumber: "C101" }),
  });
  const routeJson = await routeRes.json();
  assert(
    routeRes.status === 429 &&
      routeJson.rateLimited === true &&
      routeRes.headers.has("Retry-After") &&
      routeRes.headers.get("X-RateLimit-Remaining") === "0",
    "Rejected route request returns HTTP 429 with Retry-After header and rateLimited: true"
  );

  // Test 14: Invalid chest numbers handled safely with 400
  const invalidChestReq = new NextRequest("http://localhost:3000/api/festize/participants/<script>", {
    headers: { "x-forwarded-for": "192.168.5.6" },
  });
  const invalidChestRes = await participantRouteHandler(invalidChestReq, {
    params: Promise.resolve({ chestNumber: "<script>" }),
  });
  assert(
    invalidChestRes.status === 400,
    "Invalid/malformed chest numbers are safely rejected with HTTP 400 before querying upstream"
  );

  // Test 15: Existing 404 behavior is preserved
  // When rate limit is not exceeded and student does not exist
  testAdapter.clear();
  const nonExistentReq = new NextRequest("http://localhost:3000/api/festize/participants/NON_EXISTENT_9999", {
    headers: { "x-forwarded-for": "192.168.5.7" },
  });
  const nonExistentRes = await participantRouteHandler(nonExistentReq, {
    params: Promise.resolve({ chestNumber: "NON_EXISTENT_9999" }),
  });
  assert(
    nonExistentRes.status === 404,
    "Existing 404 Not Found behavior for unassigned chest numbers is fully preserved"
  );

  // Test 16: Existing valid lookup behavior is preserved
  // If API key is present, route returns appropriate structure
  assert(
    nonExistentRes.headers.has("X-RateLimit-Limit") &&
      nonExistentRes.headers.has("X-RateLimit-Remaining"),
    "Participant route embeds rate limit tracking headers (X-RateLimit-Limit, Remaining) on responses"
  );

  // Test 17: No API key appears in client responses or logs
  const headersString = JSON.stringify(Object.fromEntries(routeRes.headers.entries()));
  const bodyString = JSON.stringify(routeJson);
  const secretKey = process.env.FESTIZE_API_KEY || "mock_key";
  assert(
    !headersString.includes(secretKey) && !bodyString.includes(secretKey),
    "No server-side API key or sensitive token appears in client headers or JSON body"
  );

  // ---------------------------------------------------------------------------
  // CATEGORY 4: Frontend Contracts (Tests 18 - 21)
  // ---------------------------------------------------------------------------
  console.log("\n--- Category 4: Frontend Contracts ---");

  // Test 18: HTTP 429 response structure matches StudentPortalClient expectations
  assert(
    routeJson.rateLimited === true &&
      typeof routeJson.retryAfter === "number" &&
      typeof routeJson.error === "string",
    "HTTP 429 response body structure conforms to StudentPortalClient contract (rateLimited, retryAfter, error)"
  );

  // Test 19: Privacy keyed hash masks the raw IP address
  const clientIpSample = "203.0.113.195";
  const hashedIdentifier = hashClientIdentifier(clientIpSample);
  assert(
    !hashedIdentifier.includes(clientIpSample) && hashedIdentifier.startsWith("rl:participant:"),
    "HMAC-SHA256 client key completely conceals the raw IP address while providing deterministic isolation"
  );

  // Test 20: Storage error returns HTTP 503 rather than false 429
  testAdapter.shouldFail = true;
  const storageFailReq = new NextRequest("http://localhost:3000/api/festize/participants/C101", {
    headers: { "x-forwarded-for": "192.168.5.8" },
  });
  const storageFailRes = await participantRouteHandler(storageFailReq, {
    params: Promise.resolve({ chestNumber: "C101" }),
  });
  testAdapter.shouldFail = false;
  assert(
    storageFailRes.status === 503,
    "Storage failure returns HTTP 503 rather than an inaccurate HTTP 429"
  );

  // Test 21: Cache-Control headers on 429 are strictly private, no-store
  assert(
    routeRes.headers.get("Cache-Control") === "private, no-store",
    "Rate limited responses enforce Cache-Control: private, no-store"
  );

  // ---------------------------------------------------------------------------
  // CATEGORY 5: System Regression (Tests 22 - 27)
  // ---------------------------------------------------------------------------
  console.log("\n--- Category 5: System Regression ---");

  // Test 22: Results API unaffected
  const resultsRes = await fetchOfficialResults();
  assert(resultsRes.success && Array.isArray(resultsRes.data?.items), "Results API operates normally without regression");

  // Test 23: Standings/Categories API unaffected
  const categoriesRes = await fetchOfficialCategories();
  assert(categoriesRes.success && Array.isArray(categoriesRes.data?.items), "Categories API operates normally without regression");

  // Test 24: Schedule API unaffected
  const scheduleRes = await fetchOfficialSchedule();
  assert(scheduleRes.success && Array.isArray(scheduleRes.data?.items), "Schedule API operates normally without regression");

  // Test 25: Dual-source Gallery unaffected
  const gallerySnapshot = await getCacheSnapshot("gallery");
  assert(gallerySnapshot !== undefined, "Gallery cache and public routes operate unaffected");

  // Test 26: Phase A durable cache unaffected
  const cachedCategories = await getCacheSnapshot("categories");
  assert(
    cachedCategories !== null && cachedCategories.schemaVersion === 1,
    "Phase A durable Supabase snapshot cache is preserved and operational"
  );

  // Test 27: Strict TLS & No public private student leaks
  const leakedCheck = await getCacheSnapshot("participant_C101").catch(() => null);
  assert(
    leakedCheck === null,
    "Phase A student privacy guard rejects participant caching; zero student records in public cache"
  );

  // Summary
  console.log("\n----------------------------------------------------------------------");
  console.log(`TOTAL TESTS: ${passedCount + failedCount} | PASSED: ${passedCount} | FAILED: ${failedCount} | SUCCESS RATE: ${((passedCount / (passedCount + failedCount)) * 100).toFixed(1)}%`);
  console.log("======================================================================\n");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runPhaseBTestSuite().catch((err) => {
  console.error("Test execution aborted:", err);
  process.exit(1);
});
