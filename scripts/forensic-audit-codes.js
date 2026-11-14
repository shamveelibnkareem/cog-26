const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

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

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
  console.log("=== CHECKING AUDIT / ADMIN LOGS ===");
  try {
    const { data: logs, error: logErr } = await supabase.from("admin_logs").select("*").order("created_at", { ascending: false }).limit(50);
    if (logErr) {
      console.log("admin_logs table error/not found:", logErr.message);
    } else {
      console.log(`Found ${logs.length} admin logs:`);
      logs.forEach(l => console.log(`[${l.created_at}] ${l.action} - ${l.details || l.description || JSON.stringify(l)}`));
    }
  } catch (e) {
    console.log("Error querying admin_logs:", e.message);
  }

  console.log("\n=== INSPECTING COLUMNS OF event_candidates ===");
  const { data: sampleRow, error: sampleErr } = await supabase.from("event_candidates").select("*").limit(1);
  if (sampleRow && sampleRow.length > 0) {
    console.log("Columns in event_candidates:", Object.keys(sampleRow[0]));
  }

  console.log("\n=== CHECKING ALL EVENTS AND SECRET CODES ===");
  const { data: events } = await supabase.from("events").select("id, name, status, event_type, is_group_event, publication_status");
  const { data: candidates } = await supabase.from("event_candidates").select("id, event_id, candidate_name, chest_number, team_name, secret_code, checkin_status, checked_in_at, created_at, status");

  console.log(`Total events: ${events?.length}, Total candidates: ${candidates?.length}`);

  // Group candidates by event_id
  const candsByEvent = {};
  for (const c of candidates || []) {
    if (!candsByEvent[c.event_id]) candsByEvent[c.event_id] = [];
    candsByEvent[c.event_id].push(c);
  }

  for (const ev of events || []) {
    const evCands = candsByEvent[ev.id] || [];
    if (evCands.length === 0) continue;

    const checkedIn = evCands.filter(c => c.checkin_status === "checked_in");
    const withCodes = evCands.filter(c => c.secret_code);
    const checkedInWithoutCodes = evCands.filter(c => c.checkin_status === "checked_in" && !c.secret_code);
    const codesNotCheckedIn = evCands.filter(c => c.checkin_status !== "checked_in" && c.secret_code);

    // Check code anomalies:
    // e.g. duplicate codes within the event (excluding group events where teammates legitimately share code)
    const isGroup = ev.event_type === "Group" || ev.is_group_event;
    const codeCounts = {};
    for (const c of withCodes) {
      const code = String(c.secret_code).trim();
      codeCounts[code] = (codeCounts[code] || 0) + 1;
    }

    const duplicates = Object.entries(codeCounts).filter(([k, count]) => !isGroup && count > 1);

    if (checkedInWithoutCodes.length > 0 || codesNotCheckedIn.length > 0 || duplicates.length > 0) {
      console.log(`\nEvent: "${ev.name}" (ID: ${ev.id}, Type: ${ev.event_type}, Status: ${ev.status})`);
      console.log(`  Total: ${evCands.length}, Checked In: ${checkedIn.length}, With Codes: ${withCodes.length}`);
      if (checkedInWithoutCodes.length > 0) {
        console.log(`  Checked in but NO CODE (${checkedInWithoutCodes.length}):`, checkedInWithoutCodes.map(c => `${c.candidate_name} (${c.chest_number})`));
      }
      if (codesNotCheckedIn.length > 0) {
        console.log(`  Has CODE but NOT checked in (${codesNotCheckedIn.length}):`, codesNotCheckedIn.map(c => `${c.candidate_name} (${c.chest_number}): "${c.secret_code}" [checkin_status=${c.checkin_status}]`));
      }
      if (duplicates.length > 0) {
        console.log(`  DUPLICATE codes in individual event:`, duplicates);
      }
    }
  }
}

run();
