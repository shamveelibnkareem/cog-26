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

  console.log("Published events count:", publishedEvents.length);

  const res = calculateLivePreviewPointsMap(publishedEvents, cands || [], teams || [], "overall");
  console.log("Live Preview Point Map:", res.pointMap);

  console.log("\nCurrent teams table values:");
  teams?.forEach(t => console.log(`  - ${t.name}: ${t.total_points}`));

  // Check event-by-event points for the 5 corrected events:
  const targetIds = [
    "3770cb9b-1ef0-4139-ab98-4377c95d17ca", // Volley Word
    "dfab8aa6-e5ef-4f32-9d0f-e497a3ee9789", // Upanyasam
    "0e494343-20ca-48af-a513-e24f2e36ab22", // Trans (Ar-Ml)
    "f8ed5037-48ca-4b18-a131-c2b6b44ed743", // Trans (En-Ml)
    "3cfb33e4-e1ca-4032-b4a9-19138462accb"  // Moulid Vista
  ];

  console.log("\nPoints in the 5 target events according to calculateLivePreviewPointsMap:");
  for (const tid of targetIds) {
    const ev = events.find(e => e.id === tid);
    const subRes = calculateLivePreviewPointsMap([ev], cands || [], teams || [], "overall");
    console.log(`  Event: "${ev?.name}" ->`, {
      SCALARX: subRes.pointMap["scalarx"] || 0,
      NABLAX: subRes.pointMap["nablax"] || 0,
      MATRIX: subRes.pointMap["matrix"] || 0,
    });
  }
}

run();
