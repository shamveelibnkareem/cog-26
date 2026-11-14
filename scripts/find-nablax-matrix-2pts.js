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
  const [{ data: events }, { data: cands }, { data: teams }] = await Promise.all([
    supabase.from("events").select("*"),
    supabase.from("event_candidates").select("*"),
    supabase.from("teams").select("*"),
  ]);

  const { calculateLivePreviewPointsMap } = await import("../src/lib/pointCalculator");

  const publishedEvents = (events || []).filter((e) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return (s === "published" || ps === "published") && s !== "staged" && ps !== "staged";
  });

  console.log("=== COMPARING ALL 40 PUBLISHED EVENTS POINT BY POINT ===");

  const eventTable = [];

  for (const ev of publishedEvents) {
    const subRes = calculateLivePreviewPointsMap([ev], cands || [], teams || [], "overall");
    const s = subRes.pointMap["scalarx"] || 0;
    const n = subRes.pointMap["nablax"] || 0;
    const m = subRes.pointMap["matrix"] || 0;

    // Check individual candidate breakdown in this event
    const evCands = cands.filter(c => c.event_id === ev.id);
    const mCands = evCands.filter(c => c.team_name?.toUpperCase() === "MATRIX" && (c.points_awarded > 0 || c.rank || c.grade));
    const nCands = evCands.filter(c => c.team_name?.toUpperCase() === "NABLAX" && (c.points_awarded > 0 || c.rank || c.grade));
    const sCands = evCands.filter(c => c.team_name?.toUpperCase() === "SCALARX" && (c.points_awarded > 0 || c.rank || c.grade));

    eventTable.push({
      id: ev.id,
      name: ev.name,
      type: ev.event_type,
      isGroup: ev.is_group_event || ev.event_type === "Group",
      s, n, m,
      mList: mCands.map(c => `${c.candidate_name}: rk=${c.rank}, gr=${c.grade}, pts=${c.points_awarded}`).join(" | "),
      nList: nCands.map(c => `${c.candidate_name}: rk=${c.rank}, gr=${c.grade}, pts=${c.points_awarded}`).join(" | "),
      sList: sCands.map(c => `${c.candidate_name}: rk=${c.rank}, gr=${c.grade}, pts=${c.points_awarded}`).join(" | "),
    });
  }

  // Print full table
  eventTable.forEach((row, idx) => {
    console.log(`[${idx+1}] "${row.name}" (${row.type}) -> S: ${row.s} | N: ${row.n} | M: ${row.m}`);
    if (row.m > 0 || row.n > 0) {
      console.log(`     MATRIX: ${row.mList || "None"}`);
      console.log(`     NABLAX: ${row.nList || "None"}`);
    }
  });
}

run();
