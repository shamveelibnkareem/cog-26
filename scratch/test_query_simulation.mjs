process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[trimmed.slice(0, eqIdx).trim()] = val;
    }
  }
  return env;
}

const env = loadEnv();
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function testSelect() {
  console.log("Testing SELECT with hd_drive_url:");
  const resWithHd = await supabase
    .from("media_assets")
    .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url")
    .order("created_at", { ascending: false });

  console.log("resWithHd error:", resWithHd.error ? resWithHd.error.message : "NO ERROR");
  console.log("resWithHd data count:", resWithHd.data?.length || 0);

  console.log("\nTesting SELECT without hd_drive_url (original 5 columns):");
  const resWithoutHd = await supabase
    .from("media_assets")
    .select("id, file_url, caption, uploaded_by, created_at")
    .order("created_at", { ascending: false });

  console.log("resWithoutHd error:", resWithoutHd.error ? resWithoutHd.error.message : "NO ERROR");
  console.log("resWithoutHd data count:", resWithoutHd.data?.length || 0);
}

testSelect();
