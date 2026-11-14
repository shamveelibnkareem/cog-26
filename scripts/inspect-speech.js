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
  const { data: cands } = await supabase
    .from("event_candidates")
    .select("*")
    .eq("event_id", "082250d4-9acc-4ebe-bb1f-23836298de49");

  console.log("=== ARABIC SPEECH CANDIDATES ===");
  cands.forEach(c => {
    console.log({
      name: c.candidate_name,
      team: c.team_name,
      code: c.secret_code,
      rank: c.rank,
      grade: c.grade,
      pts: c.points_awarded,
      avg: c.avg_score,
      raw: c.raw_judge_score,
      j1: c.mark_judge_1,
      j2: c.mark_judge_2,
      j3: c.mark_judge_3
    });
  });

  const { data: settings } = await supabase
    .from("system_settings")
    .select("*")
    .like("setting_key", "%082250d4-9acc-4ebe-bb1f-23836298de49%");

  console.log("=== SETTINGS FOR ARABIC SPEECH ===");
  console.log(settings);
}

run();
