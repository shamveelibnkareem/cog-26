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
  console.log("=== DETAILED CANDIDATES FOR ARABIC SPEECH ===");
  const { data: speechCands } = await supabase
    .from("event_candidates")
    .select("*")
    .eq("event_id", "082250d4-9acc-4ebe-bb1f-23836298de49");

  console.table(speechCands?.map(c => ({
    name: c.candidate_name,
    chest: c.chest_number,
    team: c.team_name,
    code: c.secret_code,
    checkin: c.checkin_status,
    checked_in_at: c.checked_in_at,
    created_at: c.created_at,
    status: c.status,
    rank: c.rank,
    pts: c.points_awarded
  })));

  console.log("\n=== CHECKING ALL EVENTS FOR DUPLICATE CODES OR UNUSUAL CODES ===");
  const { data: allCands } = await supabase
    .from("event_candidates")
    .select("id, event_id, candidate_name, chest_number, team_name, secret_code, checkin_status, checked_in_at, created_at, status, avg_score, rank, points_awarded")
    .order("created_at", { ascending: true });

  const { data: allEvents } = await supabase.from("events").select("id, name, event_type, is_group_event, status");
  const eventMap = new Map(allEvents.map(e => [e.id, e]));

  const byEvent = {};
  allCands.forEach(c => {
    if (!byEvent[c.event_id]) byEvent[c.event_id] = [];
    byEvent[c.event_id].push(c);
  });

  for (const [evId, cands] of Object.entries(byEvent)) {
    const ev = eventMap.get(evId);
    const isGroup = ev?.event_type === "Group" || ev?.is_group_event;
    
    // Check duplicates
    const codeMap = {};
    cands.forEach(c => {
      if (c.secret_code) {
        const code = String(c.secret_code).trim().toUpperCase();
        if (!codeMap[code]) codeMap[code] = [];
        codeMap[code].push(c);
      }
    });

    // For individual events: duplicate codes are a major bug
    if (!isGroup) {
      for (const [code, list] of Object.entries(codeMap)) {
        if (list.length > 1) {
          console.log(`[INDIVIDUAL EVENT WITH DUPLICATE CODE] Event: "${ev?.name}" (${evId}), Code "${code}" shared by:`);
          list.forEach(c => console.log(`   - ${c.candidate_name} (${c.chest_number}, ${c.team_name}, checked_in_at: ${c.checked_in_at}, checkin_status: ${c.checkin_status})`));
        }
      }
    }

    // Check if candidates in group events have different codes within the same team/group
    if (isGroup) {
      const byTeam = {};
      cands.forEach(c => {
        const t = (c.team_name || "House").trim();
        if (!byTeam[t]) byTeam[t] = [];
        byTeam[t].push(c);
      });
      for (const [tName, tCands] of Object.entries(byTeam)) {
        const uniqueCodes = new Set(tCands.map(c => c.secret_code).filter(Boolean));
        if (uniqueCodes.size > 1) {
          console.log(`[GROUP EVENT TEAM CODE SPLIT] Event: "${ev?.name}" (${evId}), Team "${tName}" has MULTIPLE codes:`, Array.from(uniqueCodes));
          tCands.forEach(c => console.log(`   - ${c.candidate_name} (${c.chest_number}): Code "${c.secret_code}", checked_in: ${c.checkin_status}`));
        }
      }
    }
  }
}

run();
