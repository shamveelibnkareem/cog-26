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

  console.log("=== HYPOTHESIS TESTING FOR 388, 312, 285 ===");

  // 1. Raw sum of c.points_awarded for published events (no deduplication)
  const rawSumByTeam = { SCALARX: 0, NABLAX: 0, MATRIX: 0 };
  const pubEvtIds = new Set(events.filter(e => e.status === "PUBLISHED" || e.publication_status === "published").map(e => e.id));

  for (const c of cands) {
    if (!pubEvtIds.has(c.event_id)) continue;
    const t = c.team_name?.toUpperCase();
    if (rawSumByTeam[t] !== undefined) {
      rawSumByTeam[t] += Number(c.points_awarded) || 0;
    }
  }
  console.log("1. Raw sum of c.points_awarded (NO group deduplication):", rawSumByTeam);

  // 2. Check group events and how many members have points_awarded
  const groupEvents = events.filter(e => e.event_type === "Group" || e.is_group_event);
  console.log(`\nGroup events count: ${groupEvents.length}`);

  const groupDuplicatePoints = { SCALARX: 0, NABLAX: 0, MATRIX: 0 };
  for (const ge of groupEvents) {
    const geCands = cands.filter(c => c.event_id === ge.id && (Number(c.points_awarded) > 0));
    const byTeam = {};
    geCands.forEach(c => {
      const t = c.team_name?.toUpperCase();
      if (!byTeam[t]) byTeam[t] = [];
      byTeam[t].push(c);
    });
    for (const [t, list] of Object.entries(byTeam)) {
      if (list.length > 1) {
        console.log(`Group Event "${ge.name}" has ${list.length} winning members for ${t}:`, list.map(c => `${c.candidate_name}: ${c.points_awarded} pts`));
        // excess points
        const singleAward = Number(list[0].points_awarded) || 0;
        const totalAwarded = list.reduce((a, b) => a + (Number(b.points_awarded) || 0), 0);
        groupDuplicatePoints[t] = (groupDuplicatePoints[t] || 0) + (totalAwarded - singleAward);
      }
    }
  }
  console.log("\nGroup event duplicated extra points (if every member is added):", groupDuplicatePoints);

  // 3. Compare with calculateLivePreviewPointsMap (currently 382, 310, 287)
  // Target: SCALARX: 388 (+6), NABLAX: 312 (+2), MATRIX: 285 (-2)
  console.log("\nDifference from Target (388, 312, 285) vs Current (382, 310, 287):");
  console.log("  SCALARX: 388 - 382 =", 388 - 382);
  console.log("  NABLAX:  312 - 310 =", 312 - 310);
  console.log("  MATRIX:  285 - 287 =", 285 - 287);

  // 4. Find all individual candidates whose points might differ or events where points could be adjusted
  // Let's inspect event by event:
  // Is there any event where SCALARX has +6 or MATRIX has -2?
}

run();
