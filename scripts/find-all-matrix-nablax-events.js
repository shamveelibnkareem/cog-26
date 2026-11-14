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
  const [{ data: events }, { data: cands }] = await Promise.all([
    supabase.from("events").select("*"),
    supabase.from("event_candidates").select("*"),
  ]);

  const { calculateLivePreviewPointsMap } = await import("../src/lib/pointCalculator");

  const publishedEvents = (events || []).filter((e) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return (s === "published" || ps === "published") && s !== "staged" && ps !== "staged";
  });

  console.log("=== CHECKING EVENTS FOR 2-PT SWING BETWEEN NABLAX & MATRIX ===");

  for (const ev of publishedEvents) {
    const evCands = cands.filter(c => c.event_id === ev.id);
    const mCands = evCands.filter(c => c.team_name?.toUpperCase() === "MATRIX");
    const nCands = evCands.filter(c => c.team_name?.toUpperCase() === "NABLAX");

    // Look at events where MATRIX got points and NABLAX got points
    const mPts = mCands.reduce((a, b) => a + (Number(b.points_awarded) || 0), 0);
    const nPts = nCands.reduce((a, b) => a + (Number(b.points_awarded) || 0), 0);

    // Is there any event where MATRIX has exactly 2 points?
    // In our previous output:
    // [40] Arabic Speech: MATRIX has ABOOBAKER SIDHEEQ: 2 pts!
    // If ABOOBAKER SIDHEEQ's 2 pts was actually meant for NABLAX or vice versa?
    // Let's check!
    if (mPts === 2 || nPts === 2 || (mPts > 0 && nPts > 0)) {
      // Print detailed candidate info
      console.log(`\nEvent "${ev.name}" (${ev.event_type}) - M_pts: ${mPts}, N_pts: ${nPts}`);
      mCands.filter(c => c.points_awarded > 0).forEach(c => console.log(`   MATRIX: ${c.candidate_name} -> ${c.points_awarded} pts (rk=${c.rank}, gr=${c.grade}, sc=${c.avg_score})`));
      nCands.filter(c => c.points_awarded > 0).forEach(c => console.log(`   NABLAX: ${c.candidate_name} -> ${c.points_awarded} pts (rk=${c.rank}, gr=${c.grade}, sc=${c.avg_score})`));
    }
  }
}

run();
