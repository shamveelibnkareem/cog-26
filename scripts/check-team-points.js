process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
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
    const { data: teams, error } = await supabase.from("teams").select("name, total_points").order("total_points", { ascending: false });
    if (error) console.error("Error querying teams:", error);
    console.log(teams);
}
run();
