process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

function loadEnvStaged() {
  const envPath = path.resolve(process.cwd(), ".env.local.STAGED");
  if (!fs.existsSync(envPath)) return null;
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

const envStaged = loadEnvStaged();
if (!envStaged) {
  console.log("No .env.local.STAGED file");
  process.exit(0);
}

const supabaseStaged = createClient(
  envStaged.NEXT_PUBLIC_SUPABASE_URL,
  envStaged.SUPABASE_SERVICE_ROLE_KEY || envStaged.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function checkStaged() {
  console.log("Checking STAGED project:", envStaged.NEXT_PUBLIC_SUPABASE_URL);
  try {
    const { data, error } = await supabaseStaged
      .from("media_assets")
      .select("id, file_url, caption, created_at")
      .limit(10);

    if (error) {
      console.log("Staged error:", error.message, error.code);
    } else {
      console.log(`Staged media_assets count: ${data?.length || 0}`);
      if (data && data.length > 0) {
        console.log("Sample staged record:", data[0].file_url);
      }
    }
  } catch (e) {
    console.log("Staged exception:", e.message);
  }
}

checkStaged();
