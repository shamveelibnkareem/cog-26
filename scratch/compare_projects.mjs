process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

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

const clientMain = createClient(envMain.NEXT_PUBLIC_SUPABASE_URL, envMain.SUPABASE_SERVICE_ROLE_KEY || envMain.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const clientStaged = createClient(envStaged.NEXT_PUBLIC_SUPABASE_URL, envStaged.SUPABASE_SERVICE_ROLE_KEY || envStaged.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function compare() {
  console.log("Fetching from MAIN (vsoeijxwqqiilhiwsgdf):");
  const { data: mainRows, error: mainErr } = await clientMain.from("media_assets").select("*").order("created_at", { ascending: false });
  console.log("Main count:", mainRows?.length, "Main error:", mainErr?.message);

  console.log("\nFetching from STAGED (kguecxjzadfbnmellubk):");
  const { data: stagedRows, error: stagedErr } = await clientStaged.from("media_assets").select("*").order("created_at", { ascending: false });
  console.log("Staged count:", stagedRows?.length, "Staged error:", stagedErr?.message);

  console.log("\n--- MAIN ROWS ---");
  for (const r of (mainRows || [])) {
    console.log(`[${r.id}] url: ${r.file_url.split('/').pop()} created: ${r.created_at} caption: ${r.caption}`);
  }

  console.log("\n--- STAGED ROWS ---");
  for (const r of (stagedRows || [])) {
    console.log(`[${r.id}] url: ${r.file_url.split('/').pop()} created: ${r.created_at} caption: ${r.caption}`);
  }

  // Check storage in STAGED
  const { data: stagedStorageFiles } = await clientStaged.storage.from("festival_media").list("uploads");
  console.log("\nStaged storage 'uploads/' count:", stagedStorageFiles?.length || 0);
  for (const f of (stagedStorageFiles || [])) {
    console.log(`  staged storage file: ${f.name} size: ${f.metadata?.size}`);
  }

  // Also check if hd_drive_url exists in STAGED
  const { data: stagedHdCheck, error: stagedHdErr } = await clientStaged.from("media_assets").select("hd_drive_url").limit(1);
  console.log("\nStaged hd_drive_url column exists:", !stagedHdErr, stagedHdErr?.message);
}

compare();
