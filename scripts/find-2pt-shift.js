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

  console.log("=== SEARCHING FOR 2-POINT SHIFTS BETWEEN MATRIX AND NABLAX ===");

  // Find all events where MATRIX or NABLAX have points
  const candidateEvents = events.filter(e => e.status === "PUBLISHED" || e.publication_status === "published");

  for (const ev of candidateEvents) {
    const evCands = cands.filter(c => c.event_id === ev.id);
    const mtxCands = evCands.filter(c => c.team_name?.toUpperCase() === "MATRIX" && (c.points_awarded > 0 || c.grade_points > 0 || c.position_points > 0 || c.avg_score > 0));
    const nblCands = evCands.filter(c => c.team_name?.toUpperCase() === "NABLAX" && (c.points_awarded > 0 || c.grade_points > 0 || c.position_points > 0 || c.avg_score > 0));

    // Check if there is any candidate with 2 points, or rank 3 (which gives 2 points with Grade C)
    const mtxPts = mtxCands.map(c => `${c.candidate_name}: pts=${c.points_awarded}, gr=${c.grade}, rk=${c.rank}, sc=${c.avg_score}`);
    const nblPts = nblCands.map(c => `${c.candidate_name}: pts=${c.points_awarded}, gr=${c.grade}, rk=${c.rank}, sc=${c.avg_score}`);

    // If an event has 2 pts difference or involves Arabic Speech, Inthibaq, etc.
    console.log(`\nEvent: "${ev.name}" (${ev.id}) [Type: ${ev.event_type}]`);
    console.log(`  MATRIX (${mtxCands.length}):`, mtxPts);
    console.log(`  NABLAX (${nblCands.length}):`, nblPts);
  }
}

run();
