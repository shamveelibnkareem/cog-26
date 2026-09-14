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

async function main() {
  // 1. Find the Qira'ath event
  const { data: events, error: eventErr } = await supabase
    .from("events")
    .select("id, name, status, enrolled_count")
    .eq("id", "31bff732-bd1d-41a2-861c-12033743d3e5");

  console.log("Matched Events:", events);

  if (!events || events.length === 0) {
    console.log("No events matched. Fetching all events:");
    const { data: allEvts } = await supabase.from("events").select("id, name").limit(10);
    console.log(allEvts);
    return;
  }

  const qiraathEvent = events[0];
  console.log(`Using Event: ${qiraathEvent.name} (${qiraathEvent.id})`);

  // 2. Inspect current event_candidates for this event
  const { data: cands, error: candErr } = await supabase
    .from("event_candidates")
    .select("*")
    .eq("event_id", qiraathEvent.id);

  console.log(`Found ${cands?.length ?? 0} candidates for ${qiraathEvent.id}`);
  if (cands && cands.length > 0) {
    console.log("Sample candidate record:", cands[0]);
    console.log("Columns present:", Object.keys(cands[0]));
    console.log("Current statuses and codes:", cands.map(c => ({
      id: c.id,
      name: c.candidate_name,
      status: c.status,
      code_letter: c.code_letter,
      verified_at: c.verified_at,
      checked_in_at: c.checked_in_at,
      verification_timestamp: c.verification_timestamp,
    })));
  }

  // 3. Reset the candidates
  const updatePayload: Record<string, any> = {
    status: "pending",
    checkin_status: "pending",
    checked_in_at: null,
    secret_code: null,
  };

  console.log("Executing update with payload:", updatePayload);

  const { data: updateRes, error: updateErr } = await supabase
    .from("event_candidates")
    .update(updatePayload)
    .eq("event_id", qiraathEvent.id)
    .select();

  if (updateErr) {
    console.error("Update error:", updateErr);
  } else {
    console.log(`Successfully reset ${updateRes?.length ?? 0} candidates for event ${qiraathEvent.id}!`);
  }

  // 4. Also check if attendance_finalized or judge settings exist for this event
  const { data: settings } = await supabase
    .from("system_settings")
    .select("setting_key, setting_value")
    .or(`setting_key.eq.attendance_finalized_${qiraathEvent.id},setting_key.eq.judge_status_${qiraathEvent.id}`);

  console.log("Related system_settings:", settings);
}

main().catch(console.error);
