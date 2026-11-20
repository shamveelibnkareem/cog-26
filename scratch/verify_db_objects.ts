import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";

const envContent = fs.readFileSync(".env.local", "utf8");
const env: Record<string, string> = {};
envContent.split("\n").forEach((line) => {
  const [k, ...v] = line.trim().split("=");
  if (k && !k.startsWith("#")) env[k] = v.join("=");
});

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

async function checkDatabaseObjects() {
  console.log("======================================================================");
  console.log("Cognizium 2026 — Phase B: Database Objects & Permissions Verification");
  console.log("======================================================================");

  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Table existence & schema check via service_role
  console.log("[1] Checking public.festize_rate_limits table existence & columns...");
  const { data: tableCheck, error: tableError } = await adminClient
    .from("festize_rate_limits")
    .select("key, count, window_start, expires_at, updated_at")
    .limit(1);

  if (tableError) {
    console.error("FAIL: Table festize_rate_limits not found or inaccessible:", tableError.message);
  } else {
    console.log("PASS: Table festize_rate_limits exists and schema columns are verified!");
  }

  // 2. Stored Procedure check: check_rate_limit RPC
  console.log("\n[2] Checking check_rate_limit RPC function...");
  const testKey = "rl:test_probe_init";
  const { data: rpcCheck, error: rpcError } = await (adminClient as any).rpc("check_rate_limit", {
    p_key: testKey,
    p_max_requests: 10,
    p_window_seconds: 60,
  });

  if (rpcError) {
    console.error("FAIL: check_rate_limit RPC failed:", rpcError.message);
  } else {
    console.log("PASS: check_rate_limit RPC function executed successfully!");
    console.log("      RPC Output:", rpcCheck);
  }

  // 3. Stored Procedure check: cleanup_expired_rate_limits RPC
  console.log("\n[3] Checking cleanup_expired_rate_limits RPC function...");
  const { data: cleanupCheck, error: cleanupError } = await (adminClient as any).rpc(
    "cleanup_expired_rate_limits"
  );
  if (cleanupError) {
    console.error("FAIL: cleanup_expired_rate_limits RPC failed:", cleanupError.message);
  } else {
    console.log("PASS: cleanup_expired_rate_limits RPC executed successfully! Pruned count:", cleanupCheck);
  }

  // Clean up probe test key
  await adminClient.from("festize_rate_limits").delete().eq("key", testKey);

  // 4. Anonymous Security Check: verify RLS blocks anon reads and writes
  console.log("\n[4] Verifying RLS protection for anonymous clients...");
  const { data: anonReadData, error: anonReadError } = await anonClient
    .from("festize_rate_limits")
    .select("*");
  console.log("Anon Read Result:", {
    rowsReturned: anonReadData ? anonReadData.length : 0,
    error: anonReadError ? anonReadError.message : "None (empty rows due to RLS)",
  });

  const { error: anonWriteError } = await anonClient
    .from("festize_rate_limits")
    .insert({
      key: "rl:malicious_anon_key",
      count: 999,
      expires_at: new Date().toISOString(),
    });
  console.log("Anon Write Attempt:", {
    blocked: Boolean(anonWriteError),
    errorMessage: anonWriteError ? anonWriteError.message : "UNEXPECTED SUCCESS",
  });

  if (anonWriteError) {
    console.log("PASS: Anonymous writes are strictly blocked by RLS!");
  } else {
    console.error("FAIL: Anonymous write succeeded! Security violation.");
  }
}

checkDatabaseObjects().catch(console.error);
