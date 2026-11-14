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
  const { data: events } = await supabase.from("events").select("*");
  const { data: candidates } = await supabase.from("event_candidates").select("*");

  const candsByEvt = {};
  for (const c of candidates || []) {
    if (!candsByEvt[c.event_id]) candsByEvt[c.event_id] = [];
    candsByEvt[c.event_id].push(c);
  }

  console.log("=== COMPREHENSIVE EVENT-BY-EVENT AUDIT FOR CODE OVERWRITES ===");

  const results = [];

  for (const ev of events || []) {
    const cands = candsByEvt[ev.id] || [];
    if (cands.length === 0) continue;

    const checkedIn = cands.filter(c => c.checkin_status === "checked_in");
    const withCode = cands.filter(c => c.secret_code);
    const checkedInNoCode = cands.filter(c => c.checkin_status === "checked_in" && !c.secret_code);
    const codeNoCheckin = cands.filter(c => c.checkin_status !== "checked_in" && c.secret_code);

    const isGroup = ev.event_type === "Group" || ev.is_group_event;
    
    // Check duplicates in individual events
    const codeCounts = {};
    withCode.forEach(c => {
      const cd = String(c.secret_code).replace(/^Code\s*/i, "").trim().toUpperCase();
      codeCounts[cd] = (codeCounts[cd] || 0) + 1;
    });

    const duplicates = Object.entries(codeCounts).filter(([cd, count]) => !isGroup && count > 1);

    // Check if any checkin timestamp is AFTER score submission / publication
    // Or if checkins occurred at weirdly different dates
    const checkinDates = checkedIn.map(c => c.checked_in_at).filter(Boolean).sort();
    const earliestCheckin = checkinDates[0];
    const latestCheckin = checkinDates[checkinDates.length - 1];

    // Check if codes contain "Code " prefix
    const prefixedCodes = withCode.filter(c => /^Code\s+/i.test(c.secret_code));

    results.push({
      id: ev.id,
      name: ev.name,
      type: ev.event_type,
      isGroup,
      total: cands.length,
      checkedIn: checkedIn.length,
      withCode: withCode.length,
      checkedInNoCode: checkedInNoCode.length,
      codeNoCheckin: codeNoCheckin.length,
      duplicates: duplicates.map(([cd, count]) => `${cd} (x${count})`),
      prefixedCodes: prefixedCodes.length,
      earliestCheckin,
      latestCheckin,
      cands
    });
  }

  // Filter events with real issues
  const troubled = results.filter(r => 
    r.duplicates.length > 0 || 
    r.checkedInNoCode > 0 || 
    r.codeNoCheckin > 0 || 
    r.prefixedCodes > 0
  );

  console.log(`Found ${troubled.length} events with direct code anomalies:\n`);
  for (const t of troubled) {
    console.log(`Event: "${t.name}" (${t.id}) - Type: ${t.type}`);
    console.log(`  Total: ${t.total}, Checked-In: ${t.checkedIn}, With Code: ${t.withCode}`);
    if (t.duplicates.length > 0) console.log(`  🚨 DUPLICATE CODES:`, t.duplicates);
    if (t.checkedInNoCode > 0) console.log(`  ⚠️ CHECKED IN BUT NO CODE (${t.checkedInNoCode})`);
    if (t.codeNoCheckin > 0) console.log(`  ⚠️ HAS CODE BUT NOT CHECKED IN (${t.codeNoCheckin})`);
    if (t.prefixedCodes > 0) console.log(`  ⚠️ PREFIXED CODES ("Code X"): ${t.prefixedCodes}`);
    console.log(`  Check-in window: ${t.earliestCheckin} -> ${t.latestCheckin}`);
    console.log(`  Candidates:`);
    t.cands.forEach(c => {
      console.log(`    - ${c.candidate_name} (${c.chest_number}, ${c.team_name}): Code="${c.secret_code}", Status=${c.checkin_status}, At=${c.checked_in_at}`);
    });
    console.log("");
  }
}

run();
