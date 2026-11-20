import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";

// Load .env.local
const envContent = fs.readFileSync(".env.local", "utf8");
envContent.split("\n").forEach((line) => {
  const [k, ...v] = line.trim().split("=");
  if (k && !k.startsWith("#")) process.env[k] = v.join("=");
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

async function checkPhaseARegression() {
  console.log("======================================================================");
  console.log("Cognizium 2026 — Phase A & Media Regression Verification");
  console.log("======================================================================");

  // 1. Check festize_snapshots
  const { data: snapshots, error: snapErr } = await supabase
    .from("festize_snapshots")
    .select("dataset_id, last_sync_time, validation_status, updated_at");

  if (snapErr) {
    console.error("FAIL: Error reading festize_snapshots:", snapErr.message);
  } else {
    console.log("PASS: festize_snapshots table intact! Snapshots count:", snapshots?.length);
    snapshots?.forEach((s) => {
      console.log(`  - [${s.dataset_id}] Status: ${s.validation_status} | Synced: ${s.last_sync_time}`);
    });
  }

  // 2. Check media_assets
  const { count: mediaCount, error: mediaErr } = await supabase
    .from("media_assets")
    .select("*", { count: "exact", head: true });

  if (mediaErr) {
    console.error("FAIL: Error reading media_assets:", mediaErr.message);
  } else {
    console.log("PASS: media_assets table intact! Total media items:", mediaCount);
  }
}

checkPhaseARegression();
