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

  // Calculate live preview points per event
  const eventScores = [];
  for (const ev of publishedEvents) {
    const res = calculateLivePreviewPointsMap([ev], cands || [], teams || [], "overall");
    const s = res.pointMap["scalarx"] || 0;
    const n = res.pointMap["nablax"] || 0;
    const m = res.pointMap["matrix"] || 0;
    eventScores.push({ id: ev.id, name: ev.name, type: ev.event_type, isGroup: ev.is_group_event || ev.event_type === "Group", s, n, m });
  }

  // Also calculate candidate raw sum per event per team (summing c.points_awarded directly)
  const candidateRawSums = [];
  for (const ev of publishedEvents) {
    const evCands = cands.filter(c => c.event_id === ev.id);
    const s = evCands.filter(c => c.team_name?.toUpperCase() === "SCALARX").reduce((acc, c) => acc + (Number(c.points_awarded) || 0), 0);
    const n = evCands.filter(c => c.team_name?.toUpperCase() === "NABLAX").reduce((acc, c) => acc + (Number(c.points_awarded) || 0), 0);
    const m = evCands.filter(c => c.team_name?.toUpperCase() === "MATRIX").reduce((acc, c) => acc + (Number(c.points_awarded) || 0), 0);
    candidateRawSums.push({ id: ev.id, name: ev.name, s, n, m });
  }

  console.log("=== COMPARING calculateLivePreviewPointsMap vs CANDIDATE POINTS ===");
  for (let i = 0; i < publishedEvents.length; i++) {
    const ev = eventScores[i];
    const raw = candidateRawSums[i];
    const diffS = raw.s - ev.s;
    const diffN = raw.n - ev.n;
    const diffM = raw.m - ev.m;
    if (diffS !== 0 || diffN !== 0 || diffM !== 0) {
      console.log(`Event "${ev.name}" (Group: ${ev.isGroup}):`);
      console.log(`  Engine deduplicated: S=${ev.s}, N=${ev.n}, M=${ev.m}`);
      console.log(`  Raw candidate sum:   S=${raw.s}, N=${raw.n}, M=${raw.m}`);
      console.log(`  Difference:          S=+${diffS}, N=+${diffN}, M=+${diffM}`);
    }
  }
}

run();
