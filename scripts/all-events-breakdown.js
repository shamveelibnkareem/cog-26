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

  console.log("=== BREAKDOWN BY ALL 40 PUBLISHED EVENTS ===");
  let sumScalarx = 0;
  let sumNablax = 0;
  let sumMatrix = 0;

  for (const ev of publishedEvents) {
    const subRes = calculateLivePreviewPointsMap([ev], cands || [], teams || [], "overall");
    const sc = subRes.pointMap["scalarx"] || 0;
    const nb = subRes.pointMap["nablax"] || 0;
    const mx = subRes.pointMap["matrix"] || 0;
    sumScalarx += sc;
    sumNablax += nb;
    sumMatrix += mx;
    if (sc > 0 || nb > 0 || mx > 0) {
      console.log(`Event: "${ev.name}" | S: ${sc}, N: ${nb}, M: ${mx}`);
    }
  }

  console.log("\nTotal Sums:", { SCALARX: sumScalarx, NABLAX: sumNablax, MATRIX: sumMatrix });
}

run();
