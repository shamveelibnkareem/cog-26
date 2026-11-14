/**
 * scripts/verify-lockdown.js
 *
 * Automated Verification Script for Supabase Migration 24 (Partial Lockdown).
 *
 * SAFETY GUARD:
 * Refuses to run unless NEXT_PUBLIC_SUPABASE_URL strictly matches STAGING_SUPABASE_URL.
 * This guarantees this probe will NEVER execute against the production Supabase database.
 *
 * USAGE:
 *   node scripts/verify-lockdown.js
 */

const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

// ----------------------------------------------------------------------------
// 1. ENVIRONMENT LOADER & SAFETY ABORT GUARDS
// ----------------------------------------------------------------------------
function loadEnv() {
  const envFiles = [".env.local", ".env"];
  for (const file of envFiles) {
    const fullPath = path.join(__dirname, "..", file);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, "utf8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const equalsIdx = trimmed.indexOf("=");
        if (equalsIdx > 0) {
          const key = trimmed.slice(0, equalsIdx).trim();
          let val = trimmed.slice(equalsIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    }
  }
}

loadEnv();

console.log("================================================================================");
console.log("            SUPABASE PARTIAL LOCKDOWN VERIFICATION (MIGRATION 24)");
console.log("================================================================================\n");

const stagingUrl = (process.env.STAGING_SUPABASE_URL || "").trim();
const targetUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

// Safety Check 1: STAGING_SUPABASE_URL must be defined
if (!stagingUrl) {
  console.error("❌ SAFETY ABORT: 'STAGING_SUPABASE_URL' is not defined in your environment (.env.local).");
  console.error("   To protect the production database, this script refuses to run without explicit staging confirmation.");
  console.error("   Please set STAGING_SUPABASE_URL in .env.local to your staging project URL and re-run.\n");
  process.exit(1);
}

// Safety Check 2: Target URL must strictly match STAGING_SUPABASE_URL
if (targetUrl !== stagingUrl) {
  console.error("❌ SAFETY ABORT: Database URL mismatch!");
  console.error(`   NEXT_PUBLIC_SUPABASE_URL: "${targetUrl}"`);
  console.error(`   STAGING_SUPABASE_URL:     "${stagingUrl}"`);
  console.error("   Refusing to run verification on a non-staging target.\n");
  process.exit(1);
}

if (!anonKey) {
  console.error("❌ ERROR: 'NEXT_PUBLIC_SUPABASE_ANON_KEY' is missing in environment.\n");
  process.exit(1);
}

console.log(`✓ Safety Guard Passed: Target URL strictly matches STAGING_SUPABASE_URL.`);
console.log(`✓ Target URL: ${targetUrl}`);
console.log(`✓ Initializing Supabase client with ANONYMOUS public key (zero elevated roles)...\n`);

const supabase = createClient(targetUrl, anonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

// ----------------------------------------------------------------------------
// 2. TEST HARNESS & CHECKS
// ----------------------------------------------------------------------------
const results = [];

async function recordCheck(name, category, testFn, expectedFailure = true) {
  let passed = false;
  let detail = "";
  try {
    const outcome = await testFn();
    if (expectedFailure) {
      // The operation was SUPPOSED to fail (e.g. security rejection)
      if (outcome.failed) {
        passed = true;
        detail = `Blocked as expected (${outcome.message})`;
      } else {
        passed = false;
        detail = `SECURITY BREACH: Operation was permitted! Returned: ${JSON.stringify(outcome.data).slice(0, 80)}`;
      }
    } else {
      // The operation was SUPPOSED to succeed (e.g. public read)
      if (!outcome.failed) {
        passed = true;
        detail = `Readable as expected (${outcome.count ?? "OK"})`;
      } else {
        passed = false;
        detail = `UNEXPECTED FAILURE: Public data could not be read (${outcome.message})`;
      }
    }
  } catch (err) {
    if (expectedFailure) {
      passed = true;
      detail = `Blocked as expected with error: ${err.message}`;
    } else {
      passed = false;
      detail = `Exception occurred: ${err.message}`;
    }
  }

  results.push({ name, category, passed, detail });
}

async function runVerification() {
  console.log("--- PART A: VERIFYING RESTRICTED OPERATIONS ARE BLOCKED FOR ANON ---");

  // 1. Read secret_code from event_candidates
  await recordCheck("Read secret_code from event_candidates", "Data Secrecy", async () => {
    const { data, error } = await supabase.from("event_candidates").select("id, secret_code").limit(1);
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 2. Read passcode from teams (must be blocked for anon)
  await recordCheck("Read passcode from teams", "Data Secrecy", async () => {
    const { data, error } = await supabase.from("teams").select("id, passcode").limit(1);
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 3. Read qr_hash from candidates
  await recordCheck("Read qr_hash from candidates", "Data Secrecy", async () => {
    const { data, error } = await supabase.from("candidates").select("id, qr_hash").limit(1);
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 4. Read raw judge marks from event_candidates
  await recordCheck("Read raw judge marks from event_candidates", "Data Secrecy", async () => {
    const { data, error } = await supabase.from("event_candidates").select("id, raw_judge_score, admin_override_score").limit(1);
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 5. Direct INSERT on candidates
  await recordCheck("Direct INSERT into candidates", "Mutation Lockdown", async () => {
    const { data, error } = await supabase.from("candidates").insert({
      name: "Security Audit Test",
      chest_number: "SEC_TEST_999",
    });
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 6. Direct UPDATE on candidates
  await recordCheck("Direct UPDATE on candidates", "Mutation Lockdown", async () => {
    const { data, error } = await supabase
      .from("candidates")
      .update({ name: "Tampered Candidate" })
      .neq("id", "00000000-0000-0000-0000-000000000000");
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 7. Direct DELETE on candidates
  await recordCheck("Direct DELETE on candidates", "Mutation Lockdown", async () => {
    const { data, error } = await supabase
      .from("candidates")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 7b. Direct INSERT into system_settings
  await recordCheck("Direct INSERT into system_settings", "Mutation Lockdown", async () => {
    const { data, error } = await supabase.from("system_settings").insert({
      setting_key: "security_probe_test_key",
      setting_value: "unauthorized_value",
    });
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 7c. Direct UPDATE on system_settings
  await recordCheck("Direct UPDATE on system_settings", "Mutation Lockdown", async () => {
    const { data, error } = await supabase
      .from("system_settings")
      .update({ setting_value: "tampered_value" })
      .eq("setting_key", "last_published_team_points");
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 8. Execute reset_prize_claims stored procedure
  await recordCheck("Call RPC reset_prize_claims()", "RPC Lockdown", async () => {
    const { data, error } = await supabase.rpc("reset_prize_claims");
    return { failed: !!error, message: error?.message || error?.details, data };
  }, true);

  // 9. Direct upload to festival_media storage bucket
  await recordCheck("Direct upload to festival_media bucket", "Storage Lockdown", async () => {
    const probeBuffer = Buffer.from("probe_lockdown_test");
    const { data, error } = await supabase.storage
      .from("festival_media")
      .upload("security_probe_test.txt", probeBuffer, { upsert: true });
    return { failed: !!error, message: error?.message || error?.error, data };
  }, true);

  // 10. Read prize_claims (closed portal table)
  await recordCheck("Read prize_claims table", "Closed Portal Isolation", async () => {
    const { data, error } = await supabase.from("prize_claims").select("id").limit(1);
    // Should fail or return empty due to RLS/grant revoke
    const isBlocked = !!error || (Array.isArray(data) && data.length === 0);
    return {
      failed: isBlocked,
      message: error ? error.message : "Empty result under RLS",
      data,
    };
  }, true);

  console.log("\n--- PART B: VERIFYING REQUIRED PUBLIC READ ACCESS REMAINS INTACT ---");

  // 11. Read teams
  await recordCheck("Read public teams table", "Public Showcase Read", async () => {
    const { data, error } = await supabase.from("teams").select("id, name, code, total_points").limit(5);
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // 12. Read events
  await recordCheck("Read public events table", "Public Showcase Read", async () => {
    const { data, error } = await supabase.from("events").select("id, name, status, category, venue").limit(5);
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // 13. Read safe candidates columns
  await recordCheck("Read safe columns from candidates", "Public Showcase Read", async () => {
    const { data, error } = await supabase
      .from("candidates")
      .select("id, name, team_name, total_points, chest_number")
      .limit(5);
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // 14. Read safe event_candidates columns
  await recordCheck("Read safe columns from event_candidates", "Public Showcase Read", async () => {
    const { data, error } = await supabase
      .from("event_candidates")
      .select("id, candidate_name, team_name, rank, points_awarded, chest_number")
      .limit(5);
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // 15. Read media_assets
  await recordCheck("Read public media_assets table", "Public Showcase Read", async () => {
    const { data, error } = await supabase.from("media_assets").select("id, file_url, caption").limit(5);
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // 16. Read safe system_settings
  await recordCheck("Read safe system_settings keys", "Public Showcase Read", async () => {
    const { data, error } = await supabase
      .from("system_settings")
      .select("setting_key, setting_value")
      .eq("setting_key", "last_published_team_points");
    return { failed: !!error, message: error?.message, count: `${data?.length || 0} rows read` };
  }, false);

  // ----------------------------------------------------------------------------
  // 3. REPORT SUMMARY
  // ----------------------------------------------------------------------------
  console.log("\n================================================================================");
  console.log("                              LOCKDOWN AUDIT REPORT");
  console.log("================================================================================");

  let allPassed = true;
  for (const r of results) {
    const statusIcon = r.passed ? "✅ PASS" : "❌ FAIL";
    if (!r.passed) allPassed = false;
    console.log(`${statusIcon.padEnd(9)} | [${r.category.padEnd(23)}] | ${r.name}`);
    console.log(`          └─ Detail: ${r.detail}`);
  }

  console.log("================================================================================");
  if (allPassed) {
    console.log(`🎉 ALL ${results.length} SECURITY & FUNCTIONALITY CHECKS PASSED SUCCESSFULLY!`);
    console.log("   - Attack surfaces (mutations, secret codes, judge marks, storage upload) are sealed.");
    console.log("   - Public showcase pages retain full unhindered read capabilities.");
  } else {
    console.error("⚠️ SOME CHECKS FAILED! Review the audit detail lines above.");
    process.exit(1);
  }
}

runVerification().catch((err) => {
  console.error("Fatal error during audit execution:", err);
  process.exit(1);
});
