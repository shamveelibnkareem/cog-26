import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const envPath = path.resolve(process.cwd(), ".env.local");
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function testQuery() {
  const updates = [
    { name: "NABLAX", zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"] },
    { name: "MATRIX", zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"] },
    { name: "SCALARX", zones: ["HI_ZONE_CAMPUS", "D_ZONE", "P_ZONE"] },
    { name: "RADIPHY", zones: ["HI_ZONE_INTER", "D_ZONE"] },
    { name: "DECIPHY", zones: ["HI_ZONE_INTER", "D_ZONE"] },
    { name: "LOGIPHY", zones: ["HI_ZONE_INTER", "D_ZONE"] },
    { name: "METRIPHY", zones: ["HI_ZONE_INTER"] },
    { name: "NOMOPHY", zones: ["HI_ZONE_INTER"] },
    { name: "AXIOPHY", zones: ["HI_ZONE_INTER"] },
  ];

  for (const u of updates) {
    const { error } = await supabase
      .from("teams")
      .update({ participating_zones: u.zones })
      .ilike("name", u.name);
    console.log(`Updated ${u.name}:`, error ? error.message : "OK");
  }

  const { data } = await supabase.from("teams").select("name, participating_zones");
  console.log("Updated teams in DB:", data);
}

testQuery();
