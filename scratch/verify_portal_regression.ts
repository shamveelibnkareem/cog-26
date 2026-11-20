import { GET as participantRouteHandler } from "../src/app/api/festize/participants/[chestNumber]/route";
import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hashClientIdentifier } from "../src/lib/festize/rateLimiter";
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

async function testParticipantRouteLive() {
  console.log("======================================================================");
  console.log("Cognizium 2026 — Phase B: Student Portal Route & Regression Check");
  console.log("======================================================================");

  const testIp = "198.51.100.77";
  const testKey = hashClientIdentifier(testIp);
  await supabase.from("festize_rate_limits").delete().eq("key", testKey);

  try {
    // 1. Initial valid lookup within quota
    const req1 = new NextRequest("http://localhost:3000/api/festize/participants/C101", {
      headers: { "x-forwarded-for": testIp },
    });
    const res1 = await participantRouteHandler(req1, {
      params: Promise.resolve({ chestNumber: "C101" }),
    });

    console.log("[1] First request HTTP status:", res1.status);
    console.log("    Headers:", {
      limit: res1.headers.get("X-RateLimit-Limit"),
      remaining: res1.headers.get("X-RateLimit-Remaining"),
      reset: res1.headers.get("X-RateLimit-Reset"),
      cacheControl: res1.headers.get("Cache-Control"),
    });

    const json1 = await res1.json();
    console.log("    Response payload preview:", {
      success: json1.success,
      notFound: json1.notFound,
      hasData: Boolean(json1.data),
    });

    if (json1.data) {
      console.log("    Student Data verified:", {
        chest: json1.data.chestNumber,
        name: json1.data.name,
        team: json1.data.team?.name,
        programsCount: json1.data.programs?.length,
        stats: json1.data.stats,
      });
    }

    // 2. Exhaust budget (send 9 more requests)
    console.log("\n[2] Exhausting remaining 9 requests...");
    for (let i = 2; i <= 10; i++) {
      const r = await participantRouteHandler(req1, {
        params: Promise.resolve({ chestNumber: "C101" }),
      });
      if (![200, 404].includes(r.status)) {
        console.warn(`Request ${i} returned status ${r.status}`);
      }
    }

    // 3. 11th request must receive HTTP 429 Too Many Requests
    console.log("\n[3] Sending 11th request (should be rate-limited with HTTP 429)...");
    const res11 = await participantRouteHandler(req1, {
      params: Promise.resolve({ chestNumber: "C101" }),
    });
    console.log("[3] 11th request HTTP status:", res11.status);
    const json11 = await res11.json();
    console.log("[3] 11th response headers:", {
      retryAfter: res11.headers.get("Retry-After"),
      limit: res11.headers.get("X-RateLimit-Limit"),
      remaining: res11.headers.get("X-RateLimit-Remaining"),
      cacheControl: res11.headers.get("Cache-Control"),
    });
    console.log("[3] 11th response JSON:", json11);

    const is429 = res11.status === 429 && json11.rateLimited === true && res11.headers.has("Retry-After");
    console.log("[3] Verified HTTP 429 with Retry-After and rateLimited: true?:", is429 ? "PASS" : "FAIL");

    // Clean up test key
    await supabase.from("festize_rate_limits").delete().eq("key", testKey);
    console.log("\n[4] Cleaned up test key from Supabase.");

    if (!is429) {
      throw new Error("11th request did not receive expected HTTP 429!");
    }

    console.log("\n======================================================================");
    console.log("STUDENT PORTAL ROUTE VERIFICATION PASSED SUCCESSFULLY!");
    console.log("======================================================================");
  } catch (err) {
    console.error("Student portal route verification failed:", err);
    process.exit(1);
  }
}

testParticipantRouteLive();
