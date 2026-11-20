process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// Load .env.local without logging secrets
function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found");
  }
  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[key] = val;
    }
  }
  return env;
}

const env = loadEnv();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log("=== COGNIZIUM 2026 READ-ONLY SUPABASE AUDIT ===");
console.log(`Supabase URL: ${supabaseUrl}`);
console.log(`Service Role Key Available: ${Boolean(env.SUPABASE_SERVICE_ROLE_KEY)}`);
console.log(`Anon Key Available: ${Boolean(anonKey)}`);

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

const publicClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false },
});

async function runAudit() {
  const results = {
    database: {},
    fallbackStore: {},
    storage: {},
    schemaCheck: {},
    reconciliation: {},
    security: {},
  };

  // 1. Check if hd_drive_url column exists in public.media_assets
  console.log("\n[1] Checking public.media_assets schema for hd_drive_url...");
  try {
    const { data, error } = await adminClient
      .from("media_assets")
      .select("hd_drive_url")
      .limit(1);

    if (error) {
      console.log(`hd_drive_url select error: code=${error.code}, message=${error.message}`);
      results.schemaCheck.hdDriveUrlColumnExists = false;
      results.schemaCheck.error = error.message;
      results.schemaCheck.errorCode = error.code;
    } else {
      console.log("hd_drive_url column EXISTS in public.media_assets table!");
      results.schemaCheck.hdDriveUrlColumnExists = true;
    }
  } catch (err) {
    console.log(`Schema check exception: ${err.message}`);
    results.schemaCheck.hdDriveUrlColumnExists = false;
  }

  // 2. Fetch all rows from public.media_assets via admin client
  console.log("\n[2] Fetching public.media_assets via admin client...");
  try {
    const { data, error } = await adminClient
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.log(`adminClient media_assets fetch error: ${error.message} (code: ${error.code})`);
      results.database.error = error.message;
      results.database.code = error.code;
      results.database.count = 0;
      results.database.rows = [];
    } else {
      console.log(`adminClient retrieved ${data?.length || 0} rows from public.media_assets.`);
      results.database.count = data?.length || 0;
      results.database.rows = data || [];
      results.database.columns = data && data[0] ? Object.keys(data[0]) : [];
    }
  } catch (err) {
    console.log(`Error: ${err.message}`);
  }

  // 3. Fetch all rows from public.media_assets via ANON client (testing public RLS)
  console.log("\n[3] Testing public/anon read access on public.media_assets...");
  try {
    const { data: anonData, error: anonError } = await publicClient
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false });

    if (anonError) {
      console.log(`Anon client select failed: ${anonError.message}`);
      results.security.anonSelectAllowed = false;
      results.security.anonError = anonError.message;
    } else {
      console.log(`Anon client successfully retrieved ${anonData?.length || 0} rows from public.media_assets.`);
      results.security.anonSelectAllowed = true;
      results.security.anonCount = anonData?.length || 0;
    }
  } catch (err) {
    console.log(`Anon error: ${err.message}`);
  }

  // 4. Fetch fallback store from public.system_settings
  console.log("\n[4] Checking fallback store: system_settings key 'festival_media_assets_store'...");
  try {
    const { data: settingData, error: settingError } = await adminClient
      .from("system_settings")
      .select("setting_key, setting_value, updated_at")
      .eq("setting_key", "festival_media_assets_store")
      .maybeSingle();

    if (settingError) {
      console.log(`system_settings query error: ${settingError.message}`);
      results.fallbackStore.exists = false;
      results.fallbackStore.error = settingError.message;
    } else if (!settingData) {
      console.log("system_settings key 'festival_media_assets_store' DOES NOT EXIST in database.");
      results.fallbackStore.exists = false;
      results.fallbackStore.count = 0;
      results.fallbackStore.items = [];
    } else {
      console.log("system_settings key 'festival_media_assets_store' EXISTS.");
      results.fallbackStore.exists = true;
      results.fallbackStore.updated_at = settingData.updated_at;
      try {
        const parsed = JSON.parse(settingData.setting_value);
        results.fallbackStore.count = Array.isArray(parsed) ? parsed.length : 0;
        results.fallbackStore.items = Array.isArray(parsed) ? parsed : [];
        console.log(`Fallback store contains ${results.fallbackStore.count} items.`);
      } catch (pErr) {
        console.log(`Failed to parse fallback JSON: ${pErr.message}`);
        results.fallbackStore.parseError = pErr.message;
      }
    }
  } catch (err) {
    console.log(`Fallback check error: ${err.message}`);
  }

  // 5. Inspect Supabase Storage bucket 'festival_media'
  console.log("\n[5] Inspecting Supabase Storage bucket 'festival_media'...");
  try {
    const { data: rootFiles, error: rootErr } = await adminClient.storage
      .from("festival_media")
      .list("", { limit: 100 });

    if (rootErr) {
      console.log(`Storage root list error: ${rootErr.message}`);
      results.storage.rootError = rootErr.message;
    } else {
      console.log(`Root files/folders found in festival_media: ${rootFiles?.length || 0}`);
      results.storage.rootItems = rootFiles || [];
    }

    const { data: uploadFiles, error: uploadErr } = await adminClient.storage
      .from("festival_media")
      .list("uploads", { limit: 200 });

    if (uploadErr) {
      console.log(`Storage 'uploads/' list error: ${uploadErr.message}`);
      results.storage.uploadsError = uploadErr.message;
    } else {
      console.log(`Objects found in festival_media/uploads/: ${uploadFiles?.length || 0}`);
      results.storage.uploadFiles = uploadFiles || [];
    }
  } catch (err) {
    console.log(`Storage error: ${err.message}`);
  }

  // Write full audit result JSON
  fs.writeFileSync(
    path.resolve(process.cwd(), "scratch/audit_results_dump.json"),
    JSON.stringify(results, null, 2),
    "utf-8"
  );
  console.log("\nAudit scan complete. Results saved to scratch/audit_results_dump.json");
}

runAudit();
