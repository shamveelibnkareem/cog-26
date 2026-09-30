const fs = require("fs");
const { createClient } = require("d:/Documents/cognizium 26/node_modules/@supabase/supabase-js");

const envContent = fs.readFileSync("d:/Documents/cognizium 26/.env.local", "utf8");
const env = {};
envContent.split("\n").forEach((l) => {
  const m = l.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m) env[m[1]] = (m[2] || "").trim().replace(/^['"]|['"]$/g, "");
});

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function run() {
  const eventIds = [
    "3770cb9b-1ef0-4139-ab98-4377c95d17ca",
    "dfab8aa6-e5ef-4f32-9d0f-e497a3ee9789",
    "0e494343-20ca-48af-a513-e24f2e36ab22",
    "f8ed5037-48ca-4b18-a131-c2b6b44ed743",
    "3cfb33e4-e1ca-4032-b4a9-19138462accb"
  ];
  
  const { data } = await supabase.from("event_candidates").select("candidate_name, team_name, points_awarded, event_id").in("event_id", eventIds);
  
  const teamSums = {};
  for (const c of data) {
    if (c.points_awarded > 0) {
       console.log(`${c.team_name}: ${c.candidate_name} got ${c.points_awarded} (Event: ${c.event_id})`);
       teamSums[c.team_name] = (teamSums[c.team_name] || 0) + c.points_awarded;
    }
  }
  console.log("Team Sums across these 5 events:", teamSums);
}
run();
