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
  const { data: setting } = await supabase
    .from("system_settings")
    .select("*")
    .eq("setting_key", "judge_scores_082250d4-9acc-4ebe-bb1f-23836298de49")
    .single();

  const scores = JSON.parse(setting.setting_value);
  console.log("Raw Judge Scores in Arabic Speech:", scores);

  const { data: cands } = await supabase
    .from("event_candidates")
    .select("id, candidate_name, team_name, chest_number, secret_code, rank, grade, points_awarded, avg_score")
    .eq("event_id", "082250d4-9acc-4ebe-bb1f-23836298de49");

  console.table(cands);
}

run();
