process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { createClient } from "@supabase/supabase-js";
import fs from "fs";

function parseEnv(filePath) {
  const lines = fs.readFileSync(filePath, "utf-8").split("\n");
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

const envMain = parseEnv(".env.local");
const envStaged = parseEnv(".env.local.STAGED");

const clientMain = createClient(envMain.NEXT_PUBLIC_SUPABASE_URL, envMain.SUPABASE_SERVICE_ROLE_KEY);
const clientStaged = createClient(envStaged.NEXT_PUBLIC_SUPABASE_URL, envStaged.SUPABASE_SERVICE_ROLE_KEY);

async function checkWebp() {
  const { data: stagedRows } = await clientStaged.from("media_assets").select("*").order("created_at", { ascending: false });

  console.log("Checking the 9 newer rows from STAGED in MAIN storage:");
  for (const r of stagedRows.slice(0, 9)) {
    console.log(`Checking URL: ${r.file_url}`);
    try {
      const res = await fetch(r.file_url, { method: "HEAD" });
      console.log(`  HTTP status on MAIN storage CDN: ${res.status} (${res.statusText})`);
    } catch (e) {
      console.log(`  Fetch error: ${e.message}`);
    }
  }
}

checkWebp();
