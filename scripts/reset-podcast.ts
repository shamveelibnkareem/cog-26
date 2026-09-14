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
  // 1. Find the Podcast event
  const { data: events, error: eventErr } = await supabase
    .from("events")
    .select("id, name, status, enrolled_count")
    .ilike("name", "%podcast%");

  console.log("Matched Events:", events);

  if (!events || events.length === 0) {
    console.error("No podcast event found!");
    return;
  }

  const podcastEvent = events[0];
  console.log(`Using Event: ${podcastEvent.name} (${podcastEvent.id})`);

  // 2. Inspect current event_candidates
  const { data: cands, error: candErr } = await supabase
    .from("event_candidates")
    .select("id, candidate_name, team_name, chest_number, status, checkin_status, secret_code, checked_in_at")
    .eq("event_id", podcastEvent.id);

  console.log(`Found ${cands?.length ?? 0} candidates before reset:`, cands);

  // 3. Reset the candidates in event_candidates
  const updatePayload: Record<string, any> = {
    status: "pending",
    checkin_status: "pending",
    checked_in_at: null,
    secret_code: null,
  };

  const { data: updateRes, error: updateErr } = await supabase
    .from("event_candidates")
    .update(updatePayload)
    .eq("event_id", podcastEvent.id)
    .select();

  if (updateErr) {
    console.error("Update error:", updateErr);
  } else {
    console.log(`Successfully reset ${updateRes?.length ?? 0} candidates for event ${podcastEvent.id}!`);
  }

  // 4. Reset event status if it was set to live or completed
  const { error: evtStatusErr } = await supabase
    .from("events")
    .update({ status: "pending" })
    .eq("id", podcastEvent.id);

  if (evtStatusErr) {
    console.warn("Could not reset event status:", evtStatusErr);
  } else {
    console.log("Reset event status to pending.");
  }

  // 5. Clear attendance_finalized system_setting if present
  await supabase
    .from("system_settings")
    .delete()
    .eq("setting_key", `attendance_finalized_${podcastEvent.id}`);

  // Broadcast reset sync
  try {
    const channel = supabase.channel(`event-checkin-sync-${podcastEvent.id}`);
    await channel.send({
      type: "broadcast",
      event: "group_checked_in",
      payload: {
        eventId: podcastEvent.id,
        registrationIds: cands?.map((c) => c.id) || [],
        status: "pending",
        checked_in_at: null,
        secret_code: null,
      },
    });
    supabase.removeChannel(channel);
    console.log("Broadcasted reset event.");
  } catch (_) {}

  // 6. Verify final state
  const { data: verifyCands } = await supabase
    .from("event_candidates")
    .select("id, candidate_name, team_name, chest_number, status, checkin_status, secret_code, checked_in_at")
    .eq("event_id", podcastEvent.id);

  console.log("Final verified candidate state:", verifyCands);
}

main().catch(console.error);
