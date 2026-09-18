const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const envPath = path.resolve(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const idx = trimmed.indexOf("=");
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function cleanupStaleSecretCodes() {
  console.log("Checking for candidates with checkin_status != 'checked_in' and non-null secret_code...");

  // 1. Query rows that need cleanup
  const { data: staleRows, error: queryErr } = await adminSupabase
    .from("event_candidates")
    .select("id, event_id, candidate_id, chest_number, checkin_status, secret_code")
    .neq("checkin_status", "checked_in")
    .not("secret_code", "is", null);

  if (queryErr) {
    console.error("Error querying stale rows:", queryErr);
    process.exit(1);
  }

  console.log(`Found ${staleRows?.length || 0} candidate row(s) with stale/pre-assigned secret codes.`);
  staleRows?.slice(0, 10).forEach((r) => {
    console.log(`- ID: ${r.id}, Event: ${r.event_id}, Chest: ${r.chest_number}, Status: ${r.checkin_status}, Stale Code: "${r.secret_code}"`);
  });
  if (staleRows && staleRows.length > 10) {
    console.log(`... and ${staleRows.length - 10} more rows.`);
  }

  if (!staleRows || staleRows.length === 0) {
    console.log("No stale secret codes found. Everything is already clean!");
    return;
  }

  // 2. Perform cleanup: set secret_code = null
  const { error: updateErr, count } = await adminSupabase
    .from("event_candidates")
    .update({ secret_code: null }, { count: "exact" })
    .neq("checkin_status", "checked_in")
    .not("secret_code", "is", null);

  if (updateErr) {
    console.error("Error cleaning up stale secret codes:", updateErr);
    process.exit(1);
  }

  console.log(`Successfully cleared secret_code (set to NULL) for ${count} candidate(s)!`);
}

cleanupStaleSecretCodes();
