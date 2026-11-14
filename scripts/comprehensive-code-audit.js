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

function getSecretCodeLetter(index) {
  let code = "";
  let temp = index;
  while (temp >= 0) {
    code = String.fromCharCode(65 + (temp % 26)) + code;
    temp = Math.floor(temp / 26) - 1;
  }
  return code;
}

async function run() {
  const { data: events } = await supabase.from("events").select("id, name, event_type, is_group_event, group_size, status");
  const { data: candidates } = await supabase.from("event_candidates").select("*").order("created_at", { ascending: true });

  const candsByEvent = {};
  for (const c of candidates || []) {
    if (!candsByEvent[c.event_id]) candsByEvent[c.event_id] = [];
    candsByEvent[c.event_id].push(c);
  }

  console.log("================================================================================");
  console.log("            DEEP EVENT CODE LETTER AUDIT ACROSS ALL 40 EVENTS                  ");
  console.log("================================================================================\n");

  const anomalyEvents = [];

  for (const ev of events || []) {
    const cands = candsByEvent[ev.id] || [];
    if (cands.length === 0) continue;

    const isGroup = ev.event_type === "Group" || ev.is_group_event;
    
    // Checked in count
    const checkedIn = cands.filter(c => c.checkin_status === "checked_in");
    const absent = cands.filter(c => c.status === "ABSENT" || c.checkin_status === "absent");
    const pending = cands.filter(c => c.checkin_status !== "checked_in" && c.status !== "ABSENT" && c.checkin_status !== "absent");

    // Codes assigned
    const codes = cands.map(c => c.secret_code ? String(c.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase() : null).filter(Boolean);
    const uniqueCodes = Array.from(new Set(codes));

    // For individual events
    if (!isGroup) {
      const codeCounts = {};
      codes.forEach(c => codeCounts[c] = (codeCounts[c] || 0) + 1);
      const duplicates = Object.entries(codeCounts).filter(([k, v]) => v > 1);

      // Check missing letters from expected pool (0 to checkedIn.length - 1)
      const expectedPool = Array.from({ length: cands.length }, (_, i) => getSecretCodeLetter(i));
      const expectedCheckedInPool = Array.from({ length: checkedIn.length }, (_, i) => getSecretCodeLetter(i));

      const missingFromCheckedIn = expectedCheckedInPool.filter(l => !uniqueCodes.includes(l));
      const outOfRange = uniqueCodes.filter(l => !expectedPool.includes(l));

      if (duplicates.length > 0 || missingFromCheckedIn.length > 0 || codes.length !== checkedIn.length) {
        anomalyEvents.push({
          event: ev,
          total: cands.length,
          checkedInCount: checkedIn.length,
          codesCount: codes.length,
          uniqueCodes: uniqueCodes.sort(),
          duplicates,
          missingFromCheckedIn,
          cands
        });
      }
    } else {
      // Group events: check sub-groups
      const groupSize = ev.group_size ? Number(ev.group_size) : 2;
      // Group by team
      const byTeam = {};
      cands.forEach(c => {
        const t = (c.team_name || "House").trim();
        if (!byTeam[t]) byTeam[t] = [];
        byTeam[t].push(c);
      });

      let hasSplit = false;
      const teamSplits = [];
      for (const [t, tcands] of Object.entries(byTeam)) {
        const uCodes = Array.from(new Set(tcands.map(c => c.secret_code).filter(Boolean)));
        if (uCodes.length > 1 && tcands.length <= groupSize) {
          hasSplit = true;
          teamSplits.push({ team: t, codes: uCodes, cands: tcands });
        }
      }

      if (hasSplit) {
        anomalyEvents.push({
          event: ev,
          isGroup: true,
          teamSplits,
          cands
        });
      }
    }
  }

  console.log(`Found ${anomalyEvents.length} events with Code Letter anomalies:\n`);
  for (const an of anomalyEvents) {
    console.log(`--------------------------------------------------------------------------------`);
    console.log(`EVENT: "${an.event.name}" (ID: ${an.event.id}, Type: ${an.event.event_type}, Status: ${an.event.status})`);
    if (!an.isGroup) {
      console.log(`  Total: ${an.total}, Checked-In: ${an.checkedInCount}, Total Codes: ${an.codesCount}`);
      console.log(`  Unique Codes Present: [${an.uniqueCodes.join(", ")}]`);
      if (an.duplicates.length > 0) {
        console.log(`  🚨 DUPLICATES:`, an.duplicates);
      }
      if (an.missingFromCheckedIn.length > 0) {
        console.log(`  ⚠️ MISSING EXPECTED LETTERS:`, an.missingFromCheckedIn);
      }
      console.log(`  Candidate Roster:`);
      an.cands.forEach(c => {
        console.log(`    - ${c.candidate_name} | Chest: ${c.chest_number} | Team: ${c.team_name} | Code: "${c.secret_code}" | Checkin: ${c.checkin_status} (${c.checked_in_at}) | Score: ${c.avg_score} | Rank: ${c.rank}`);
      });
    } else {
      console.log(`  Group Event Anomaly - Split Teams:`);
      an.teamSplits.forEach(ts => {
        console.log(`    Team "${ts.team}" has multiple codes: [${ts.codes.join(", ")}]`);
        ts.cands.forEach(c => console.log(`      - ${c.candidate_name} (${c.chest_number}): Code "${c.secret_code}", Checkin: ${c.checkin_status}`));
      });
    }
  }
}

run();
