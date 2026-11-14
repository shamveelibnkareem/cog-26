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
  console.log("=== INSPECTING TEAMS TABLE DETAILED FIELDS ===");
  const { data: teams } = await supabase.from("teams").select("*");
  console.log(teams);

  console.log("\n=== INSPECTING SYSTEM SETTINGS FOR LAST PUBLISHED TELEMETRY ===");
  const { data: settings } = await supabase.from("system_settings").select("*");
  console.log(settings);
}

run();
