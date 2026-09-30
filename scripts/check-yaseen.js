const fs = require("fs");
const { createClient } = require("d:/Documents/cognizium 26/node_modules/@supabase/supabase-js");
const envContent = fs.readFileSync("d:/Documents/cognizium 26/.env.local", "utf8");
const env = {};
envContent.split("\n").forEach((l) => {
  const m = l.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m) env[m[1]] = (m[2] || "").trim().replace(/^['"]|['"]$/g, "");
});
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
supabase.from('event_candidates').select('candidate_name, team_name, chest_number').eq('event_id', '0e494343-20ca-48af-a513-e24f2e36ab22').ilike('candidate_name', '%YASEEN%').then(r=>console.log(r.data));
