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

const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
  console.log("=== APPLYING 2-POINT ADJUSTMENT: HIFZUL MUTHOON (MUHEEZ -> NABLAX) ===");

  // 1. Update candidate record b094189b-2c4a-44ef-b167-1dcb21d766ad in Hifzul Muthoon
  const { data: candBefore, error: fetchErr } = await adminSupabase
    .from("event_candidates")
    .select("*")
    .eq("id", "b094189b-2c4a-44ef-b167-1dcb21d766ad")
    .single();

  if (fetchErr || !candBefore) {
    console.error("Error fetching candidate:", fetchErr);
    process.exit(1);
  }

  console.log("Candidate before adjustment:", {
    name: candBefore.candidate_name,
    team: candBefore.team_name,
    rank: candBefore.rank,
    grade: candBefore.grade,
    pts: candBefore.points_awarded,
  });

  const { error: updCandErr } = await adminSupabase
    .from("event_candidates")
    .update({
      team_name: "NABLAX",
      team_color: "#004900",
    })
    .eq("id", "b094189b-2c4a-44ef-b167-1dcb21d766ad");

  if (updCandErr) {
    console.error("Error updating candidate:", updCandErr);
    process.exit(1);
  }
  console.log("Successfully updated MUHEEZ team_name to NABLAX in Hifzul Muthoon!");

  // 2. Recalculate all standings
  const [{ data: events }, { data: cands }, { data: teams }] = await Promise.all([
    adminSupabase.from("events").select("*"),
    adminSupabase.from("event_candidates").select("*"),
    adminSupabase.from("teams").select("*"),
  ]);

  const { calculateLivePreviewPointsMap } = await import("../src/lib/pointCalculator");

  const publishedEvents = (events || []).filter((e) => {
    const s = (e.status || "").toLowerCase();
    const ps = (e.publication_status || "").toLowerCase();
    return (s === "published" || ps === "published") && s !== "staged" && ps !== "staged";
  });

  const previewOverall = calculateLivePreviewPointsMap(publishedEvents, cands || [], teams || [], "overall").pointMap;
  const previewHiZone = calculateLivePreviewPointsMap(publishedEvents, cands || [], teams || [], "Hi zone").pointMap;
  const previewDZone = calculateLivePreviewPointsMap(publishedEvents, cands || [], teams || [], "D zone").pointMap;
  const previewPZone = calculateLivePreviewPointsMap(publishedEvents, cands || [], teams || [], "P zone").pointMap;

  console.log("\nNew Calculated Standings:", {
    SCALARX: previewOverall["scalarx"],
    NABLAX: previewOverall["nablax"],
    MATRIX: previewOverall["matrix"],
  });

  // 3. Persist to authoritative teams table
  for (const t of teams || []) {
    const key = t.name.toLowerCase();
    const total = previewOverall[key] || 0;
    const hiZonePoints = previewHiZone[key] || 0;
    const dZonePoints = previewDZone[key] || 0;
    const pZonePoints = previewPZone[key] || 0;

    const updatedZp = {
      HI_ZONE_CAMPUS: hiZonePoints,
      HI_ZONE_INTER: (t.zone_points)?.HI_ZONE_INTER || hiZonePoints,
      D_ZONE: dZonePoints,
      P_ZONE: pZonePoints,
    };

    const { error: updErr } = await adminSupabase
      .from("teams")
      .update({
        total_points: total,
        published_score: total,
        zone_points: updatedZp,
      })
      .eq("id", t.id);

    if (updErr) {
      console.error(`Failed to update ${t.name}:`, updErr);
    } else {
      console.log(`Updated ${t.name} -> Total: ${total}`);
    }
  }

  // 4. Verify Final Standings
  const { data: updatedTeams } = await adminSupabase
    .from("teams")
    .select("name, total_points, published_score")
    .in("name", ["SCALARX", "NABLAX", "MATRIX"])
    .order("total_points", { ascending: false });

  console.log("\n========================================================");
  console.log("FINAL AUTHORITATIVE TEAMS TABLE STANDINGS:");
  console.log(updatedTeams);
  console.log("========================================================");
}

run();
