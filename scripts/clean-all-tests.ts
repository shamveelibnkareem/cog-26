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
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function cleanAll() {
  const eventId = "ffc8f3f2-be90-49cc-aa03-8391a8315fee";

  // Reset candidates
  await supabase
    .from("event_candidates")
    .update({
      avg_score: null,
      raw_judge_score: null,
      marks_out_of_100: null,
      status: "pending",
      publication_status: "draft",
    })
    .eq("event_id", eventId);

  // Reset events
  await supabase
    .from("events")
    .update({
      status: "live",
      publication_status: "draft",
    })
    .eq("id", eventId);

  // Clean system_settings for this event
  await supabase
    .from("system_settings")
    .delete()
    .in("setting_key", [
      `judge_status_${eventId}`,
      `locked_judges_${eventId}`,
      `judge_scores_${eventId}`,
      "judge_scores_test",
      "judge_status_test",
    ]);

  console.log("Cleaned test data.");
}

cleanAll();
