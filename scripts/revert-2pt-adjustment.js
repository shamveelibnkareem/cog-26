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
  console.log("=== REVERTING 2-POINT ADJUSTMENT: RESTORING MUHEEZ (COG40213) TO MATRIX ===");

  // 1. Update candidate record b094189b-2c4a-44ef-b167-1dcb21d766ad back to MATRIX
  const { error: updCandErr } = await adminSupabase
    .from("event_candidates")
    .update({
      team_name: "MATRIX",
      team_color: "#630031",
    })
    .eq("id", "b094189b-2c4a-44ef-b167-1dcb21d766ad");

  if (updCandErr) {
    console.error("Error restoring candidate MUHEEZ:", updCandErr);
    process.exit(1);
  }
  console.log("Successfully restored Candidate MUHEEZ (COG40213) to MATRIX!");

  // 2. Fetch fresh data & recalculate all standings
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

  console.log("\nAuthoritative Recalculated Standings:", {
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
  console.log("FINAL CANONICAL TEAMS TABLE STANDINGS (TRUTHFUL STATE):");
  console.log(updatedTeams);
  console.log("========================================================");
}

run();
